'use client';
import { ADDON_TIERS } from '@/lib/addonTiers';
import AddonTierInfo from '@/components/AddonTierInfo';
import SeoImage from '@/components/SeoImage';

import type { CSSProperties, ReactNode } from 'react';
import { Fragment, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { BREyebrow, BRChip, BRPrimary } from '@/components/BR';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import { ApiError, mediaUrl } from '@/lib/api';
import { resolveScooterRouteId } from '@/lib/displayScooter';
import {
  ApiAddon,
  ApiAvailabilityCalendar,
  ApiBookingQuote,
  ApiScooterDetail,
  AvailabilityDayStatus,
  endpoints,
  unwrapList,
} from '@/lib/endpoints';
import { bookingDraftStore } from '@/lib/bookingDraft';
import { formatAddonPriceType } from '@/lib/addonPricing';
import { isEsimAddon, esimLabels, toggleWithSingleEsim } from '@/lib/esimAddons';
import { formatCurrencyAmount, useCurrency } from '@/lib/i18n/CurrencyProvider';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { formatAppliedTariffLabel } from '@/lib/rentalRates';
import { type BookingExtraContent, BOOKING_COPY } from '@/lib/siteContentExtras';
import { useSiteContentPreview } from '@/lib/siteContentPreview';
import { PageTitleSync } from '@/lib/usePageSettings';

const quoteCache = new Map<string, ApiBookingQuote>();

function numberParam(value: string | null) {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseAddonIds(value: string | null) {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => Number(item))
    .filter((item) => Number.isFinite(item));
}

function addonPriceValue(addon: ApiAddon) {
  return Number(addon.priceUSD ?? addon.price_usd ?? addon.price ?? 0);
}

function addonPriceIdrValue(addon: ApiAddon) {
  return Number(addon.priceIDR ?? addon.price_idr ?? 0);
}

function getAddonName(addon: ApiAddon, locale: string): string {
  if (addon.translations && addon.translations.length > 0) {
    const translation = addon.translations.find((t) => t.language === locale);
    if (translation?.name) return translation.name;
  }
  return addon.name;
}

function toAddonOptions(addons: ApiAddon[], locale: string) {
  return addons;
}

function formatDateKey(year: number, month: number, day: number) {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseDateKey(key: string): Date | null {
  if (!key) return null;
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function compareKey(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export default function BookingPage() {
  return (
    <Suspense fallback={null}>
      <PageTitleSync pageKey="booking" />
      <BookingPageInner />
    </Suspense>
  );
}

function BookingPageInner() {
  const { t, locale, localizeHref } = useLocale();
  const { marker } = useSiteContentPreview();
  const { currency: selectedCurrency, convertPrice, convertAmountValue } = useCurrency();
  const copy = {
    ...BOOKING_COPY.en,
    ...(BOOKING_COPY[locale as keyof typeof BOOKING_COPY] || BOOKING_COPY.en),
    ...(t.booking as Partial<BookingExtraContent>),
  } as BookingExtraContent;
  const addressRequiredMessage = copy.addressRequired;
  const router = useRouter();
  const search = useSearchParams();

  const scooterId = numberParam(search.get('scooter_id'));
  const initialName = search.get('name') || 'Scooter';
  const rawRouteId = search.get('route_id') || search.get('slug') || search.get('name') || '';
  const routeId = resolveScooterRouteId(rawRouteId, initialName) || rawRouteId;
  const initialPrice = Number(search.get('price') || '0') || 0;

  const [scooter, setScooter] = useState<ApiScooterDetail | null>(null);
  const [addons, setAddons] = useState<ApiAddon[]>([]);
  const [loadingScooter, setLoadingScooter] = useState(Boolean(scooterId || routeId));
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedAddOnIds, setSelectedAddOnIds] = useState<number[]>(parseAddonIds(search.get('addons')));
  const [addonDays, setAddonDays] = useState<Record<number, number>>({});
  const [addonStart, setAddonStart] = useState<Record<number, string>>({});
  const [addonStock, setAddonStock] = useState<Record<string, { free: number; total: number; key: string | null }>>({});
  const [esimOpen, setEsimOpen] = useState(false);

  const [startDateKey, setStartDateKey] = useState<string>('');
  const [endDateKey, setEndDateKey] = useState<string>('');
  const [startTime, setStartTime] = useState(search.get('start_time') || '09:00');
  const [endTime, setEndTime] = useState(search.get('end_time') || '18:00');

  const [deliveryAddress, setDeliveryAddress] = useState('');
  // Delivery area picked by the customer; its center point lets the server price the delivery.
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZoneOption[]>([]);
  const [deliveryZoneId, setDeliveryZoneId] = useState<string>('');
  const [promoCode, setPromoCode] = useState('');

  const [quote, setQuote] = useState<ApiBookingQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    endpoints.bootstrap(locale)
      .then((bootstrap) => {
        if (cancelled) return;
        setDeliveryZones((bootstrap.deliveryZones || []).map((zone) => ({
          id: zone.id,
          name: zone.name,
          free: zone.freeDelivery !== false,
          feeIdr: zone.deliveryFeeIDR || 0,
          latitude: zone.latitude ?? null,
          longitude: zone.longitude ?? null,
        })));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [locale]);

  const selectedZone = useMemo(
    () => deliveryZones.find((zone) => String(zone.id) === deliveryZoneId) || null,
    [deliveryZones, deliveryZoneId],
  );
  const zoneCopy = DELIVERY_ZONE_COPY[locale] || DELIVERY_ZONE_COPY.en;

  useEffect(() => {
    let cancelled = false;

    if (!scooterId && !routeId) {
      setLoadingScooter(false);
      setLoadError(copy.noScooter);
      return;
    }

    setLoadingScooter(true);
    setLoadError(null);

    const detailRequest = scooterId
      ? endpoints.scooter(scooterId, locale)
      : endpoints.scooter(routeId, locale);

    detailRequest
      .then(async (detail) => {
        if (cancelled) return;
        setScooter(detail);
        if (detail.available_addons?.length) {
          setAddons(toAddonOptions(detail.available_addons, locale));
        } else {
          const addonList = unwrapList(await endpoints.addons(locale));
          if (!cancelled) setAddons(toAddonOptions(addonList, locale));
        }
      })
      .catch(async (error) => {
        if (cancelled) return;
        try {
          const addonList = unwrapList(await endpoints.addons(locale));
          if (!cancelled) setAddons(toAddonOptions(addonList, locale));
        } catch {}
        setLoadError(error instanceof ApiError ? error.message : t.auth.error);
      })
      .finally(() => {
        if (!cancelled) setLoadingScooter(false);
      });

    return () => {
      cancelled = true;
    };
  }, [copy.noScooter, locale, routeId, scooterId, t.auth.error]);

  const effectiveScooterId = scooterId || (scooter ? Number(scooter.id) : null);

  const isDateRangeValid = Boolean(
    startDateKey &&
      endDateKey &&
      compareKey(startDateKey, endDateKey) <= 0 &&
      new Date(`${endDateKey}T${endTime}:00`).getTime() >
        new Date(`${startDateKey}T${startTime}:00`).getTime()
  );

  const quoteRequest = useMemo(() => {
    if (!effectiveScooterId || !isDateRangeValid) return null;
    return {
      scooter_id: effectiveScooterId,
      start_datetime: `${startDateKey}T${startTime}:00`,
      end_datetime: `${endDateKey}T${endTime}:00`,
      delivery_time: `${startDateKey}T${startTime}:00`,
      delivery_address: deliveryAddress.trim() || undefined,
      delivery_latitude: selectedZone?.latitude ?? undefined,
      delivery_longitude: selectedZone?.longitude ?? undefined,
      add_on_ids: selectedAddOnIds.length ? selectedAddOnIds : undefined,
      add_on_days: (() => {
        const d: Record<string, number> = {};
        selectedAddOnIds.forEach((id) => {
          if (addonDays[id]) d[String(id)] = addonDays[id];
        });
        return Object.keys(d).length ? d : undefined;
      })(),
      add_on_starts: (() => {
        const d: Record<string, string> = {};
        selectedAddOnIds.forEach((id) => {
          if (addonDays[id] && addonStart[id]) d[String(id)] = addonStart[id];
        });
        return Object.keys(d).length ? d : undefined;
      })(),
      promo_code: promoCode.trim() || undefined,
      payment_method: 'online_card' as const,
    };
  }, [
    deliveryAddress,
    selectedZone,
    effectiveScooterId,
    endDateKey,
    endTime,
    isDateRangeValid,
    promoCode,
    selectedAddOnIds,
    addonDays,
    addonStart,
    startDateKey,
    startTime,
  ]);

  // 2612: accessory stock (boxes, surf racks, camera) for the chosen bike and dates
  useEffect(() => {
    if (!effectiveScooterId) return;
    let alive = true;
    endpoints
      .addonStockFree({
        scooter_id: effectiveScooterId,
        start: isDateRangeValid ? `${startDateKey}T${startTime}:00` : undefined,
        end: isDateRangeValid ? `${endDateKey}T${endTime}:00` : undefined,
        periods: (() => {
          if (!isDateRangeValid) return undefined;
          const p: Record<string, [string, string]> = {};
          Object.entries(addonDays).forEach(([id, n]) => {
            if (!n) return;
            const st = addonStart[Number(id)] || startDateKey;
            const e = new Date(`${st}T${startTime}:00`);
            e.setDate(e.getDate() + n);
            const pad = (x: number) => String(x).padStart(2, '0');
            p[id] = [`${st}T${startTime}:00`, `${e.getFullYear()}-${pad(e.getMonth() + 1)}-${pad(e.getDate())}T${startTime}:00`];
          });
          return Object.keys(p).length ? JSON.stringify(p) : undefined;
        })(),
      })
      .then((res) => {
        if (!alive || !res) return;
        setAddonStock(res);
        const blocked = Object.entries(res).filter(([, v]) => v.free <= 0).map(([k]) => Number(k));
        if (blocked.length) setSelectedAddOnIds((cur) => cur.filter((id) => !blocked.includes(id)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [effectiveScooterId, isDateRangeValid, startDateKey, startTime, endDateKey, endTime, addonDays, addonStart]);

  const quoteKey = useMemo(() => (quoteRequest ? JSON.stringify(quoteRequest) : null), [quoteRequest]);

  useEffect(() => {
    if (!quoteRequest || !quoteKey) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    const cached = quoteCache.get(quoteKey);
    if (cached) {
      setQuote(cached);
      setQuoteError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setQuoteLoading(true);
      endpoints.bookingCalculate(quoteRequest, controller.signal)
        .then((response) => {
          quoteCache.set(quoteKey, response);
          setQuote(response);
          setQuoteError(null);
        })
        .catch((error) => {
          if (controller.signal.aborted) return;
          setQuote(null);
          setQuoteError(error instanceof ApiError ? error.message : t.auth.error);
        })
        .finally(() => {
          if (!controller.signal.aborted) setQuoteLoading(false);
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [quoteKey, quoteRequest, t.auth.error]);

  function handleContinueToPayment() {
    if (!deliveryAddress.trim() || !deliveryZoneId || !quoteRequest || !effectiveScooterId || !quote || quoteError) {
      return;
    }

    bookingDraftStore.set({
      scooter_id: effectiveScooterId,
      route_id: routeId || undefined,
      name: scooter?.title || initialName,
      image: scooter?.main_image ? mediaUrl(scooter.main_image) : null,
      currency: selectedCurrency,
      start_datetime: quoteRequest.start_datetime,
      end_datetime: quoteRequest.end_datetime,
      delivery_time: quoteRequest.delivery_time,
      delivery_address: quoteRequest.delivery_address,
      delivery_latitude: quoteRequest.delivery_latitude,
      delivery_longitude: quoteRequest.delivery_longitude,
      delivery_zone_id: selectedZone?.id ?? null,
      add_on_ids: quoteRequest.add_on_ids,
      add_on_days: quoteRequest.add_on_days,
      add_on_starts: quoteRequest.add_on_starts,
      promo_code: quoteRequest.promo_code,
    });

    const paymentQuery = new URLSearchParams({
      scooter_id: String(effectiveScooterId),
      name: scooter?.title || initialName,
      step: '3',
    });

    if (routeId) paymentQuery.set('route_id', routeId);
    router.push(`/payment?${paymentQuery.toString()}`);
  }

  const displayName = scooter?.title || initialName;
  const displayImage = scooter?.main_image ? mediaUrl(scooter.main_image) : null;
  const displayStatus = scooter?.status || 'available';
  const hasDeliveryAddress = Boolean(deliveryAddress.trim());
  // Always use the user-selected currency for display — never let the API currency override it.
  const currency = selectedCurrency;
  // The API always returns amounts in USD regardless of the currency param in the request.
  const quoteCurrency = 'USD';
  const rentalDays = Number(quote?.rental_days || 0);
  const spanDays = isDateRangeValid
    ? Math.max(1, Math.ceil((new Date(`${endDateKey}T${endTime}:00`).getTime() - new Date(`${startDateKey}T${startTime}:00`).getTime()) / 86400000))
    : 0;
  const appliedTariffLabel = formatAppliedTariffLabel(quote?.applied_tariff, locale);
  const effectiveRatePerDay = quote?.applied_tariff
    ? selectedCurrency === 'IDR' && quote.applied_tariff.effective_daily_price_idr != null
      ? Number(quote.applied_tariff.effective_daily_price_idr)
      : convertAmountValue(Number(quote.applied_tariff.effective_daily_price_usd || 0), quoteCurrency, selectedCurrency)
    : 0;

  const addonsSubtotal = useMemo(() => {
    return selectedAddOnIds.reduce((sum, id) => {
      const found = addons.find((a) => a.id === id);
      return sum + (found ? addonPriceValue(found) : 0);
    }, 0);
  }, [addons, selectedAddOnIds]);
  const addonsSubtotalIdr = useMemo(() => {
    return selectedAddOnIds.reduce((sum, id) => {
      const found = addons.find((a) => a.id === id);
      return sum + (found ? addonPriceIdrValue(found) : 0);
    }, 0);
  }, [addons, selectedAddOnIds]);

  // When the selected currency is IDR, prefer the exact admin-entered figures the backend
  // computes from price_idr/billed_periods over re-deriving them from the USD total through
  // the currency switcher's exchange rate — that round-trip could disagree with what's shown
  // in the tariffs table.
  const isIdrCurrency = selectedCurrency === 'IDR';
  const baseTotal = quote
    ? isIdrCurrency && quote.base_price_idr != null
      ? quote.base_price_idr
      : convertAmountValue(Number(quote.base_price || 0), quoteCurrency, selectedCurrency)
    : convertPrice(initialPrice || 0);
  const addonsTotal = quote
    ? isIdrCurrency && quote.add_ons_price_idr != null
      ? quote.add_ons_price_idr
      : convertAmountValue(Number(quote.add_ons_price || 0), quoteCurrency, selectedCurrency)
    : convertPrice(addonsSubtotal);
  const deliveryTotal = quote
    ? isIdrCurrency && quote.delivery_price_idr != null
      ? quote.delivery_price_idr
      : convertAmountValue(Number(quote.delivery_price || 0), quoteCurrency, selectedCurrency)
    : 0;
  const rawGrandTotal = quote ? Number(quote.total_price || 0) : 0;
  const grandTotal = quote && rawGrandTotal > 0
    ? isIdrCurrency && quote.total_price_idr != null
      ? quote.total_price_idr
      : convertAmountValue(rawGrandTotal, quoteCurrency, selectedCurrency)
    : baseTotal + addonsTotal + deliveryTotal;
  const discountTotal = quote && Number(quote.discount_amount || 0) > 0
    ? isIdrCurrency && quote.discount_amount_idr != null
      ? quote.discount_amount_idr
      : convertAmountValue(Number(quote.discount_amount), quoteCurrency, selectedCurrency)
    : 0;
  const promoApplied = Boolean(promoCode.trim() && discountTotal > 0);

  // IDR is the primary display currency everywhere — show it first and put the
  // user-selected currency next to it as an approximate equivalent. These mirror the
  // selected-currency totals above but always resolve to IDR.
  const fmtIdr = (amount: number) =>
    formatCurrencyAmount(amount, 'IDR', 'en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const showSecondaryCurrency = selectedCurrency !== 'IDR';
  const effectiveRatePerDayIdr = quote?.applied_tariff
    ? quote.applied_tariff.effective_daily_price_idr != null
      ? Number(quote.applied_tariff.effective_daily_price_idr)
      : convertAmountValue(Number(quote.applied_tariff.effective_daily_price_usd || 0), quoteCurrency, 'IDR')
    : 0;
  const baseTotalIdr = quote
    ? quote.base_price_idr != null
      ? quote.base_price_idr
      : convertAmountValue(Number(quote.base_price || 0), quoteCurrency, 'IDR')
    : convertPrice(initialPrice || 0, 'IDR');
  const addonsTotalIdr = quote
    ? quote.add_ons_price_idr != null
      ? quote.add_ons_price_idr
      : convertAmountValue(Number(quote.add_ons_price || 0), quoteCurrency, 'IDR')
    : addonsSubtotalIdr || convertPrice(addonsSubtotal, 'IDR');
  const deliveryTotalIdr = quote
    ? quote.delivery_price_idr != null
      ? quote.delivery_price_idr
      : convertAmountValue(Number(quote.delivery_price || 0), quoteCurrency, 'IDR')
    : 0;
  const grandTotalIdr = quote && rawGrandTotal > 0
    ? quote.total_price_idr != null
      ? quote.total_price_idr
      : convertAmountValue(rawGrandTotal, quoteCurrency, 'IDR')
    : baseTotalIdr + addonsTotalIdr + deliveryTotalIdr;
  const discountTotalIdr = quote && Number(quote.discount_amount || 0) > 0
    ? quote.discount_amount_idr != null
      ? quote.discount_amount_idr
      : convertAmountValue(Number(quote.discount_amount), quoteCurrency, 'IDR')
    : 0;

  const selectedAddonsLabel = copy.selectedAddons
    .replace('{n}', String(selectedAddOnIds.length))
    .replace('${amount}', fmtIdr(addonsTotalIdr))
    .replace('{amount}', fmtIdr(addonsTotalIdr));

  const canConfirmDates = Boolean(quote && !quoteLoading && !quoteError && isDateRangeValid && hasDeliveryAddress && deliveryZoneId);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#fff', color: '#000' }}>
      <SiteHeader />

      <section className="br-booking-hero" style={{ padding: '56px 48px 28px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <BREyebrow><span {...marker('booking.pageEyebrow')}>{copy.pageEyebrow}</span></BREyebrow>
        <h1 className="br-display" style={{ fontSize: 'clamp(40px, 7vw, 76px)', lineHeight: 0.94, letterSpacing: '-0.04em', margin: '12px 0 14px' }}>
          <span {...marker('booking.pageTitle')}>{copy.pageTitle}</span>
        </h1>
        <p {...marker('booking.pageDesc')} style={{ margin: 0, maxWidth: 760, color: 'rgba(0,0,0,0.62)', lineHeight: 1.65 }}>
          {copy.pageDesc}
        </p>
      </section>

      <section className="br-booking-content" style={{ padding: '32px 48px 88px' }}>
        <div className="br-booking-payment-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 420px', gap: 24, alignItems: 'start' }}>
          <div className="br-booking-main-column" style={{ display: 'grid', gap: 24 }}>
            <div className="br-booking-card" style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 22, padding: 24 }}>
              <div className="br-mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'rgba(0,0,0,0.55)' }}>
                <span {...marker('booking.selectedScooter')}>{copy.selectedScooter}</span>
              </div>
              {loadingScooter ? (
                <div className="br-mono" style={{ marginTop: 16, color: 'rgba(0,0,0,0.55)' }}>{t.common.loading}</div>
              ) : (
                <div className="br-booking-selected-grid" style={{ display: 'grid', gridTemplateColumns: '160px minmax(0, 1fr)', gap: 18, marginTop: 16 }}>
                  <div style={{ borderRadius: 16, background: '#F5F5F5', minHeight: 120, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
                    {displayImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <SeoImage src={displayImage} alt={displayName} style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 12 }} />
                    ) : (
                      <div className="br-mono" style={{ color: 'rgba(0,0,0,0.45)', fontSize: 12 }}><span {...marker('booking.photo')}>{copy.photo}</span></div>
                    )}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <div className="br-display" style={{ fontSize: 28, lineHeight: 1 }}>
                        {displayName}
                      </div>
                      <BRChip status={displayStatus} />
                    </div>
                    <div style={{ marginTop: 10, color: 'rgba(0,0,0,0.58)', fontSize: 14, lineHeight: 1.55 }}>
                      {scooter?.type || t.nav.book}
                      {scooter?.engine_capacity ? ` · ${scooter.engine_capacity}cc` : ''}
                    </div>
                    <div style={{ marginTop: 14 }}>
                      <Link href={localizeHref(routeId ? `/scooter/${routeId}` : '/catalog')} className="br-mono" style={{ color: '#000', fontSize: 12 }}>
                        <span {...marker('booking.changeScooter')}>{copy.changeScooter}</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )}
              {loadError ? <div className="br-mono" style={{ marginTop: 16, color: '#B91C1C' }}>{loadError}</div> : null}
            </div>

            <div className="br-booking-card" style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 22, padding: 24 }}>
              <div className="br-mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'rgba(0,0,0,0.55)' }}>
                <span {...marker('booking.timeTitle')}>{copy.timeTitle}</span>
              </div>
              <div className="br-booking-time-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14, marginTop: 18 }}>
                <Field label={copy.startTime} contentKey="booking.startTime">
                  <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} style={inputStyle} />
                </Field>
                <Field label={copy.endTime} contentKey="booking.endTime">
                  <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} style={inputStyle} />
                </Field>
              </div>
              {startDateKey && endDateKey && !isDateRangeValid ? (
                <div className="br-mono" {...marker('booking.invalidRange')} style={{ marginTop: 14, color: '#B91C1C', fontSize: 12 }}>
                  {copy.invalidRange}
                </div>
              ) : null}
            </div>

            <AvailabilityCalendarBlock
              scooterId={effectiveScooterId}
              locale={locale}
              copy={copy}
              startDateKey={startDateKey}
              endDateKey={endDateKey}
              onPick={(start, end) => {
                setStartDateKey(start);
                setEndDateKey(end);
              }}
            />

            <div className="br-booking-card" style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 22, padding: 24 }}>
              <div className="br-mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'rgba(0,0,0,0.55)' }}>
               
              </div>
              <div style={{ display: 'grid', gap: 14, marginTop: 18 }}>
                <Field label={zoneCopy.label}>
                  <select
                    value={deliveryZoneId}
                    onChange={(e) => setDeliveryZoneId(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">{zoneCopy.placeholder}</option>
                    {deliveryZones.map((zone) => (
                      <option key={zone.id} value={String(zone.id)}>
                        {zone.name} — {zone.free ? zoneCopy.free : zone.feeIdr ? `Rp ${zone.feeIdr.toLocaleString('id-ID')}` : zoneCopy.onRequest}
                      </option>
                    ))}
                    <option value="other">{zoneCopy.other}</option>
                  </select>
                </Field>
                {!deliveryZoneId && isDateRangeValid ? (
                  <div className="br-mono" style={{ color: '#B91C1C', fontSize: 12 }}>{zoneCopy.required}</div>
                ) : null}
                <Field label={copy.addressLabel} contentKey="booking.addressLabel">
                  <textarea
                    {...marker('booking.addressPlaceholder')}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    rows={3}
                    placeholder={copy.addressPlaceholder}
                    style={{ ...inputStyle, resize: 'vertical', minHeight: 96 }}
                  />
                </Field>
                {!hasDeliveryAddress && isDateRangeValid ? (
                  <div className="br-mono" {...marker('booking.addressRequired')} style={{ color: '#B91C1C', fontSize: 12 }}>
                    {addressRequiredMessage}
                  </div>
                ) : null}
                <Field label={copy.promoCode} contentKey="booking.promoCode">
                  <input {...marker('booking.optional')} value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder={copy.optional} style={inputStyle} />
                  {promoCode.trim() && !quoteLoading && (
                    promoApplied
                      ? <div className="br-mono" {...marker('booking.promoApplied')} style={{ marginTop: 8, color: '#16A34A', fontSize: 12 }}>
                          {copy.promoApplied.replace('{amount}', formatCurrencyAmount(discountTotal, selectedCurrency))}
                        </div>
                      : quote
                        ? <div className="br-mono" {...marker('booking.promoInvalid')} style={{ marginTop: 8, color: '#B91C1C', fontSize: 12 }}>
                            {copy.promoInvalid}
                          </div>
                        : null
                  )}
                </Field>
              </div>
            </div>

            <div className="br-booking-card" style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 22, padding: 24 }}>
              <div className="br-mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'rgba(0,0,0,0.55)' }}>
                <span {...marker('booking.addonsTitle')}>{copy.addonsTitle}</span>
              </div>
              <p {...marker('booking.addonsHelp')} style={{ margin: '12px 0 0', color: 'rgba(0,0,0,0.62)', lineHeight: 1.55 }}>
                {copy.addonsHelp}
              </p>
              {(() => {
                // Артур 26.12: клиент выбирает 1 или 2 шлема (второй бесплатно, хранится как доп second_helmet)
                const helmetAddon = addons.find((a) => a.code === 'second_helmet');
                if (!helmetAddon) return null;
                const two = selectedAddOnIds.includes(helmetAddon.id);
                const label = locale === 'ru' ? 'Шлемы' : locale === 'id' ? 'Helm' : 'Helmets';
                const opt = (n: 1 | 2) => {
                  const active = (n === 2) === two;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSelectedAddOnIds((cur) => (n === 2 ? (cur.includes(helmetAddon.id) ? cur : [...cur, helmetAddon.id]) : cur.filter((id) => id !== helmetAddon.id)))}
                      style={{ minWidth: 52, padding: '10px 16px', borderRadius: 12, cursor: 'pointer', fontWeight: 700, border: active ? '1px solid #FFD700' : '1px solid rgba(0,0,0,0.08)', background: active ? 'rgba(255,215,0,0.16)' : '#F5F5F5' }}
                    >
                      {n}
                    </button>
                  );
                };
                return (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 18, padding: '12px 16px', borderRadius: 14, background: '#FAFAFA', border: '1px solid rgba(0,0,0,0.06)' }}>
                    <span>{label}</span>
                    <span style={{ display: 'flex', gap: 8 }}>{opt(1)}{opt(2)}</span>
                  </div>
                );
              })()}
              {addons.length > 0 ? (
                <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
                  {(() => {
                    const esimList = addons.filter(isEsimAddon);
                    if (!esimList.length) return null;
                    const lbl = esimLabels(locale);
                    const minIdr = Math.min(...esimList.map((a) => addonPriceIdrValue(a) || convertPrice(addonPriceValue(a), 'IDR')));
                    const picked = esimList.find((a) => selectedAddOnIds.includes(a.id));
                    return (
                      <button
                        key="esim-group"
                        type="button"
                        onClick={() => setEsimOpen((v) => !v)}
                        className="br-booking-addon-option"
                        aria-expanded={esimOpen}
                        style={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%',
                          textAlign: 'left', padding: '14px 16px', borderRadius: 14,
                          border: picked ? '1px solid #FFD700' : '1px solid rgba(0,0,0,0.08)',
                          background: picked ? 'rgba(255,215,0,0.16)' : '#F5F5F5', cursor: 'pointer', order: 1,
                        }}
                      >
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span>{lbl.title}</span>
                          <span style={{ fontSize: 12, opacity: 0.6 }}>{picked ? getAddonName(picked, locale) : lbl.hint}</span>
                        </span>
                        <span className="br-mono" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span>{picked ? fmtIdr(addonPriceIdrValue(picked) || convertPrice(addonPriceValue(picked), 'IDR')) : `${lbl.from} ${fmtIdr(minIdr)}`}</span>
                          <span style={{ display: 'inline-block', transform: esimOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>▾</span>
                        </span>
                      </button>
                    );
                  })()}
                  {addons.filter((a) => a.code !== 'second_helmet' && (!isEsimAddon(a) || esimOpen)).map((addon) => {
                    const selected = selectedAddOnIds.includes(addon.id);
                    const stockInfo = addonStock[String(addon.id)];
                    const soldOut = Boolean(stockInfo && stockInfo.free <= 0);
                    const stockText = stockInfo
                      ? soldOut
                        ? stockInfo.total === 0
                          ? locale === 'ru' ? 'Нет для этого байка' : locale === 'id' ? 'Tidak tersedia untuk motor ini' : 'Not available for this bike'
                          : locale === 'ru' ? 'Нет в наличии на эти даты' : locale === 'id' ? 'Habis untuk tanggal ini' : 'Not available for these dates'
                        : locale === 'ru' ? `Свободно: ${stockInfo.free}` : locale === 'id' ? `Tersedia: ${stockInfo.free}` : `Available: ${stockInfo.free}`
                      : null;
                    const tierDaysOn = Boolean(ADDON_TIERS[addon.code || ''] && selected && spanDays > 1);
                    const curDays = Math.min(addonDays[addon.id] || spanDays, spanDays);
                    return (
                      <Fragment key={addon.id}>
                      <button
                        key={addon.id}
                        type="button"
                        disabled={soldOut && !selected}
                        onClick={() =>
                          setSelectedAddOnIds((current) => toggleWithSingleEsim(current, addon.id, addons))
                        }
                        className="br-booking-addon-option"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                          width: isEsimAddon(addon) ? 'calc(100% - 16px)' : '100%',
                          textAlign: 'left',
                          padding: '14px 16px',
                          borderRadius: 14,
                          border: selected ? '1px solid #FFD700' : '1px solid rgba(0,0,0,0.08)',
                          background: selected ? 'rgba(255,215,0,0.16)' : '#F5F5F5',
                          cursor: soldOut && !selected ? 'not-allowed' : 'pointer',
                          opacity: soldOut && !selected ? 0.55 : 1,
                          order: isEsimAddon(addon) ? 2 : 0,
                          marginLeft: isEsimAddon(addon) ? 16 : 0,
                        }}
                      >
                        {(() => {
                          const tier = ADDON_TIERS[addon.code || ''];
                          return (
                            <span style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: 1, minWidth: 0 }}>
                              {tier?.image ? <img src={tier.image} alt={getAddonName(addon, locale)} width={52} height={52} style={{ borderRadius: 12, objectFit: 'contain', background: '#fff', flexShrink: 0 }} /> : null}
                              <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                                <span style={{ fontWeight: tier ? 600 : undefined }}>{getAddonName(addon, locale)}</span>
                                <AddonTierInfo code={addon.code} locale={locale} stock={stockInfo} />
                              </span>
                            </span>
                          );
                        })()}
                        {ADDON_TIERS[addon.code || ''] ? null : <span className="br-mono" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                          <span>{ADDON_TIERS[addon.code || ''] ? (locale === 'ru' ? 'от ' : locale === 'id' ? 'dari ' : 'from ') : ''}{fmtIdr(addonPriceIdrValue(addon) || convertPrice(addonPriceValue(addon), 'IDR'))}</span>
                          <span style={{ fontSize: 12, opacity: 0.6 }}>{ADDON_TIERS[addon.code || ''] ? (locale === 'ru' ? 'за 1 день' : locale === 'id' ? 'per 1 hari' : 'per 1 day') : formatAddonPriceType(addon, locale)}</span>
                          {showSecondaryCurrency ? (
                            <span style={{ fontSize: 12, opacity: 0.6 }}>≈ {formatCurrencyAmount(convertPrice(addonPriceValue(addon)), selectedCurrency)}</span>
                          ) : null}
                        </span>}
                      </button>
                      {tierDaysOn ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '-4px 0 4px', padding: '10px 16px', borderRadius: 12, background: 'rgba(255,215,0,0.10)', fontSize: 13 }}>
                          <span>{locale === 'ru' ? 'Нужна не на весь срок? Сколько дней:' : locale === 'id' ? 'Tidak untuk seluruh masa sewa? Berapa hari:' : 'Not for the whole rental? How many days:'}</span>
                          <select
                            value={curDays}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setAddonDays((p) => ({ ...p, [addon.id]: v >= spanDays ? 0 : v }));
                            }}
                            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)', background: '#fff', fontSize: 13 }}
                          >
                            {Array.from({ length: spanDays }, (_, n) => n + 1).map((n) => (
                              <option key={n} value={n}>
                                {n === spanDays ? (locale === 'ru' ? `${n} - весь срок` : locale === 'id' ? `${n} - seluruh masa` : `${n} - whole rental`) : n}
                              </option>
                            ))}
                          </select>
                          {addonDays[addon.id] ? (
                            <>
                              <span>{locale === 'ru' ? 'с' : locale === 'id' ? 'mulai' : 'from'}</span>
                              <select
                                value={addonStart[addon.id] || startDateKey}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setAddonStart((p) => ({ ...p, [addon.id]: v }));
                                }}
                                style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)', background: '#fff', fontSize: 13 }}
                              >
                                {Array.from({ length: Math.max(1, spanDays - curDays + 1) }, (_, n) => {
                                  const d = new Date(`${startDateKey}T12:00:00`);
                                  d.setDate(d.getDate() + n);
                                  const pad = (x: number) => String(x).padStart(2, '0');
                                  const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
                                  return (
                                    <option key={key} value={key}>{`${pad(d.getDate())}.${pad(d.getMonth() + 1)}`}</option>
                                  );
                                })}
                              </select>
                            </>
                          ) : null}
                        </div>
                      ) : null}
                      </Fragment>
                    );
                  })}
                </div>
              ) : (
                <div className="br-mono" {...marker('booking.addonsUnavailable')} style={{ marginTop: 16, color: 'rgba(0,0,0,0.55)', fontSize: 12 }}>
                  {copy.addonsUnavailable}
                </div>
              )}
            </div>
          </div>

          <aside className="br-booking-summary-aside" style={{ position: 'sticky', top: 90, display: 'grid', gap: 18 }}>
            <div className="br-booking-summary-card" style={{ borderRadius: 22, background: '#F5F5F5', padding: 24 }}>
              <div className="br-mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'rgba(0,0,0,0.55)' }}>
                <span {...marker('booking.summaryTitle')}>{copy.summaryTitle}</span>
              </div>
              <div className="br-display" style={{ marginTop: 12, fontSize: 28, lineHeight: 1 }}>
                {displayName}
              </div>
              <div style={{ marginTop: 10, color: 'rgba(0,0,0,0.58)', lineHeight: 1.55 }}>
                {startDateKey && endDateKey
                  ? `${startDateKey} ${startTime} — ${endDateKey} ${endTime}`
                  : <span {...marker('booking.pickDates')}>{copy.pickDates}</span>}
              </div>
              <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.58)', lineHeight: 1.55 }}>
                {rentalDays ? `${rentalDays} ${t.common.day}` : <span {...marker('booking.datesNotSelected')}>{copy.datesNotSelected}</span>}
              </div>
              {appliedTariffLabel ? (
                <div className="br-mono" style={{ marginTop: 8, color: 'rgba(0,0,0,0.62)', fontSize: 12 }}>
                  Tariff: {appliedTariffLabel}
                </div>
              ) : null}
              <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.58)', lineHeight: 1.55 }}>
                {selectedAddOnIds.length
                  ? selectedAddonsLabel
                  : <span {...marker('booking.noOptions')}>{copy.noOptions}</span>}
              </div>

              <div style={{ display: 'grid', gap: 10, marginTop: 22 }}>
                {quote?.applied_tariff ? (
                  <PriceRow
                    contentKey="booking.dailyRate"
                    label={`Rate / ${t.common.day}`}
                    value={fmtIdr(effectiveRatePerDayIdr)}
                    secondary={showSecondaryCurrency ? `≈ ${formatCurrencyAmount(effectiveRatePerDay, currency)}` : undefined}
                  />
                ) : null}
                <PriceRow
                  contentKey="booking.base"
                  label={copy.base}
                  value={fmtIdr(baseTotalIdr)}
                  secondary={showSecondaryCurrency ? `≈ ${formatCurrencyAmount(baseTotal, currency)}` : undefined}
                />
                <PriceRow
                  contentKey="booking.addons"
                  label={copy.addons}
                  value={fmtIdr(addonsTotalIdr)}
                  secondary={showSecondaryCurrency ? `≈ ${formatCurrencyAmount(addonsTotal, currency)}` : undefined}
                />
                <PriceRow
                  contentKey="booking.delivery"
                  label={copy.delivery}
                  value={fmtIdr(deliveryTotalIdr)}
                  secondary={showSecondaryCurrency ? `≈ ${formatCurrencyAmount(deliveryTotal, currency)}` : undefined}
                />
                {discountTotal > 0 ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
                    <span {...marker('booking.discountLabel')} style={{ color: '#16A34A', fontSize: 13 }}>{copy.discountLabel} ({promoCode})</span>
                    <span className="br-mono" style={{ color: '#16A34A', fontWeight: 700, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                      <span>−{fmtIdr(discountTotalIdr)}</span>
                      {showSecondaryCurrency ? <span style={{ fontSize: 12, opacity: 0.7 }}>≈ −{formatCurrencyAmount(discountTotal, currency)}</span> : null}
                    </span>
                  </div>
                ) : null}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 18, paddingTop: 18, borderTop: '1px solid rgba(0,0,0,0.08)' }}>
                <span className="br-display" {...marker('booking.estimatedTotal')} style={{ fontSize: 20 }}>{copy.estimatedTotal}</span>
                <span className="br-mono" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                  <span style={{ fontSize: 28, fontWeight: 700 }}>{fmtIdr(grandTotalIdr)}</span>
                  {showSecondaryCurrency ? <span style={{ fontSize: 13, opacity: 0.6 }}>≈ {formatCurrencyAmount(grandTotal, currency)}</span> : null}
                </span>
              </div>

              {quoteLoading ? <div className="br-mono" style={{ marginTop: 16, color: 'rgba(0,0,0,0.55)' }}>{t.common.loading}</div> : null}
              {quoteError ? <div className="br-mono" style={{ marginTop: 16, color: '#B91C1C' }}>{quoteError}</div> : null}

              <BRPrimary onClick={handleContinueToPayment} disabled={!canConfirmDates} full style={{ marginTop: 22 }}>
                <span {...marker('booking.continueToPayment')}>{copy.continueToPayment}</span>
              </BRPrimary>

              <div {...marker('booking.nextStepHint')} style={{ marginTop: 14, color: 'rgba(0,0,0,0.58)', fontSize: 13, lineHeight: 1.55 }}>
                {copy.nextStepHint}
              </div>
            </div>
          </aside>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

type CalendarMonth = {
  year: number;
  month: number;
  data: ApiAvailabilityCalendar | null;
};

function AvailabilityCalendarBlock({
  scooterId,
  locale,
  copy,
  startDateKey,
  endDateKey,
  onPick,
}: {
  scooterId: number | null;
  locale: string;
  copy: BookingExtraContent;
  startDateKey: string;
  endDateKey: string;
  onPick: (start: string, end: string) => void;
}) {
  const { t } = useLocale();
  const { marker } = useSiteContentPreview();
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [months, setMonths] = useState<CalendarMonth[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!scooterId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    const m1Date = new Date(cursor.year, cursor.month, 1);
    const m2Date = new Date(cursor.year, cursor.month + 1, 1);

    Promise.all([
      endpoints.scooterAvailability(scooterId, {
        year: m1Date.getFullYear(),
        month: m1Date.getMonth() + 1,
      }),
      endpoints.scooterAvailability(scooterId, {
        year: m2Date.getFullYear(),
        month: m2Date.getMonth() + 1,
      }),
    ])
      .then(([data1, data2]) => {
        if (cancelled) return;
        setMonths([
          {
            year: m1Date.getFullYear(),
            month: m1Date.getMonth(),
            data: 'days' in data1 ? (data1 as ApiAvailabilityCalendar) : null,
          },
          {
            year: m2Date.getFullYear(),
            month: m2Date.getMonth(),
            data: 'days' in data2 ? (data2 as ApiAvailabilityCalendar) : null,
          },
        ]);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof ApiError ? e.message : copy.loadAvailabilityFailed);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [copy.loadAvailabilityFailed, cursor.month, cursor.year, scooterId]);

  const dayStatusMap = useMemo(() => {
    const map = new Map<string, AvailabilityDayStatus>();
    for (const m of months) {
      if (m.data) {
        for (const day of m.data.days) {
          map.set(day.date, day.status);
        }
      }
    }
    return map;
  }, [months]);

  const handleDayClick = useCallback(
    (key: string) => {
      const status = dayStatusMap.get(key) || 'available';
      if (status !== 'available') return;
      const dayDate = parseDateKey(key);
      if (!dayDate || dayDate < today) return;

      if (!startDateKey || (startDateKey && endDateKey)) {
        onPick(key, '');
        return;
      }
      if (compareKey(key, startDateKey) < 0) {
        onPick(key, '');
        return;
      }
      // Validate that range has no booked days
      const start = parseDateKey(startDateKey);
      const end = parseDateKey(key);
      if (!start || !end) return;
      const cursorD = new Date(start);
      while (cursorD <= end) {
        const k = formatDateKey(cursorD.getFullYear(), cursorD.getMonth(), cursorD.getDate());
        const s = dayStatusMap.get(k) || 'available';
        if (s !== 'available') {
          onPick(key, '');
          return;
        }
        cursorD.setDate(cursorD.getDate() + 1);
      }
      onPick(startDateKey, key);
    },
    [dayStatusMap, endDateKey, onPick, startDateKey, today]
  );

  function shiftMonth(delta: number) {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    const minDate = new Date(today.getFullYear(), today.getMonth(), 1);
    if (next < minDate) return;
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  }

  return (
    <div className="br-booking-card br-booking-calendar-panel" style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 20, padding: '20px 22px' }}>
      <div className="br-booking-calendar-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div className="br-mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'rgba(0,0,0,0.55)' }}>
          <span {...marker('booking.calendarTitle')}>{copy.calendarTitle}</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" onClick={() => shiftMonth(-1)} className="br-mono" style={{ ...navButtonStyle, padding: '4px 10px', fontSize: 13 }}>←</button>
          <button type="button" onClick={() => shiftMonth(1)} className="br-mono" style={{ ...navButtonStyle, padding: '4px 10px', fontSize: 13 }}>→</button>
        </div>
      </div>

      <div className="br-booking-calendar-legend" style={{ display: 'flex', gap: 14, marginTop: 10, color: 'rgba(0,0,0,0.62)', fontSize: 12 }}>
        <Legend color="#16A34A" label={copy.legendAvailable} contentKey="booking.legendAvailable" />
        <Legend color="#DC2626" label={copy.legendBooked} contentKey="booking.legendBooked" />
        <Legend color="#FFD700" label={copy.legendSelected} contentKey="booking.legendSelected" />
      </div>

      {loading && <div className="br-mono" style={{ marginTop: 12, color: 'rgba(0,0,0,0.55)', fontSize: 12 }}>{t.common.loading}</div>}
      {error && <div className="br-mono" style={{ marginTop: 12, color: '#B91C1C', fontSize: 12 }}>{error}</div>}

      <div className="br-booking-calendar-months" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginTop: 14 }}>
        {months.map((m) => (
          <MonthGrid
            key={`${m.year}-${m.month}`}
            year={m.year}
            month={m.month}
            locale={locale}
            weekdays={copy.weekdays}
            today={today}
            startDateKey={startDateKey}
            endDateKey={endDateKey}
            statusMap={dayStatusMap}
            onPick={handleDayClick}
          />
        ))}
      </div>

      {startDateKey && !endDateKey ? (
        <div className="br-mono" {...marker('booking.pickEndDate')} style={{ marginTop: 12, color: 'rgba(0,0,0,0.62)', fontSize: 12 }}>
          {copy.pickEndDate.replace('{date}', startDateKey)}
        </div>
      ) : null}
    </div>
  );
}

function MonthGrid({
  year,
  month,
  locale,
  weekdays,
  today,
  startDateKey,
  endDateKey,
  statusMap,
  onPick,
}: {
  year: number;
  month: number;
  locale: string;
  weekdays: readonly string[];
  today: Date;
  startDateKey: string;
  endDateKey: string;
  statusMap: Map<string, AvailabilityDayStatus>;
  onPick: (key: string) => void;
}) {
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7; // Monday = 0

  const monthLabel = firstDay.toLocaleString(locale, { month: 'long', year: 'numeric' });
  const cells: Array<{ day: number; key: string } | null> = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, key: formatDateKey(year, month, d) });
  }

  return (
    <div className="br-booking-month-grid" style={{ background: 'rgba(0,0,0,0.015)', borderRadius: 14, padding: 12, border: '1px solid rgba(0,0,0,0.05)' }}>
      <div className="br-mono" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(0,0,0,0.7)', textAlign: 'center', marginBottom: 8 }}>
        {monthLabel}
      </div>
      <div className="br-booking-month-days" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, fontSize: 12 }}>
        {weekdays.map((d, i) => (
          <div key={i} className="br-mono" style={{ textAlign: 'center', color: 'rgba(0,0,0,0.4)', padding: '2px 0', fontSize: 12 }}>
            {d}
          </div>
        ))}
        {cells.map((cell, idx) => {
          if (!cell) return <div key={idx} style={{ height: 28 }} />;
          const dayDate = new Date(year, month, cell.day);
          const isPast = dayDate < today;
          const status = statusMap.get(cell.key) || (isPast ? 'booked' : 'available');
          const isAvailable = status === 'available' && !isPast;
          const inRange =
            startDateKey &&
            endDateKey &&
            compareKey(cell.key, startDateKey) >= 0 &&
            compareKey(cell.key, endDateKey) <= 0;
          const isStart = cell.key === startDateKey;
          const isEnd = cell.key === endDateKey;
          const selected = isStart || isEnd || inRange;

          let bg = '#F5F5F5';
          let color = 'rgba(0,0,0,0.35)';
          if (isAvailable) {
            bg = 'rgba(22,163,74,0.12)';
            color = '#15803D';
          }
          if (status !== 'available' || isPast) {
            bg = 'rgba(220,38,38,0.10)';
            color = 'rgba(220,38,38,0.85)';
          }
          if (selected) {
            bg = '#FFD700';
            color = '#000';
          }

          return (
            <button
              key={cell.key}
              type="button"
              disabled={!isAvailable}
              onClick={() => onPick(cell.key)}
              style={{
                height: 28,
                border: 'none',
                borderRadius: 6,
                background: bg,
                color,
                cursor: isAvailable ? 'pointer' : 'not-allowed',
                fontSize: 12,
                fontFamily: 'var(--br-mono)',
                fontWeight: selected ? 700 : 500,
                display: 'grid',
                placeItems: 'center',
                padding: 0,
                transition: 'all 0.15s ease',
              }}
              aria-label={`${cell.key} ${status}`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Legend({ color, label, contentKey }: { color: string; label: string; contentKey?: string }) {
  const { marker } = useSiteContentPreview();
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 10, height: 10, borderRadius: 3, background: color, display: 'inline-block' }} />
      <span {...(contentKey ? marker(contentKey) : {})}>{label}</span>
    </span>
  );
}

type DeliveryZoneOption = {
  id: number;
  name: string;
  free: boolean;
  feeIdr: number;
  latitude: number | null;
  longitude: number | null;
};

const DELIVERY_ZONE_COPY: Record<string, { label: string; placeholder: string; free: string; onRequest: string; other: string; required: string }> = {
  en: { label: 'Delivery area', placeholder: 'Choose your area', free: 'free', onRequest: 'price on request', other: 'Other area — price on request', required: 'Choose the delivery area.' },
  ru: { label: 'Район доставки', placeholder: 'Выберите район', free: 'бесплатно', onRequest: 'цена по запросу', other: 'Другой район — цена по запросу', required: 'Выберите район доставки.' },
  zh: { label: '送车区域', placeholder: '请选择区域', free: '免费', onRequest: '价格面议', other: '其他区域——价格面议', required: '请选择送车区域。' },
  id: { label: 'Area pengantaran', placeholder: 'Pilih area', free: 'gratis', onRequest: 'harga sesuai permintaan', other: 'Area lain — harga sesuai permintaan', required: 'Pilih area pengantaran.' },
  de: { label: 'Liefergebiet', placeholder: 'Gebiet wählen', free: 'kostenlos', onRequest: 'Preis auf Anfrage', other: 'Anderes Gebiet — Preis auf Anfrage', required: 'Bitte Liefergebiet wählen.' },
  fr: { label: 'Zone de livraison', placeholder: 'Choisissez votre zone', free: 'gratuit', onRequest: 'prix sur demande', other: 'Autre zone — prix sur demande', required: 'Choisissez la zone de livraison.' },
};

function Field({ label, children, contentKey }: { label: string; children: ReactNode; contentKey?: string }) {
  const { marker } = useSiteContentPreview();
  return (
    <label style={{ display: 'grid', gap: 8 }}>
      <span {...(contentKey ? marker(contentKey) : {})} className="br-mono" style={{ fontSize: 12, letterSpacing: '0.12em', color: 'rgba(0,0,0,0.55)' }}>
        {label.toUpperCase()}
      </span>
      {children}
    </label>
  );
}

function PriceRow({ label, value, secondary, contentKey }: { label: string; value: string; secondary?: string; contentKey?: string }) {
  const { marker } = useSiteContentPreview();
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
      <span {...(contentKey ? marker(contentKey) : {})} style={{ color: 'rgba(0,0,0,0.58)' }}>{label}</span>
      <span className="br-mono" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
        <span>{value}</span>
        {secondary ? <span style={{ fontSize: 12, opacity: 0.6 }}>{secondary}</span> : null}
      </span>
    </div>
  );
}

const inputStyle: CSSProperties = {
  width: '100%',
  minHeight: 48,
  borderRadius: 14,
  border: '1px solid rgba(0,0,0,0.12)',
  background: '#fff',
  padding: '12px 14px',
  fontSize: 15,
  color: '#000',
  outline: 'none',
};

const navButtonStyle: CSSProperties = {
  border: '1px solid rgba(0,0,0,0.12)',
  background: '#fff',
  width: 32,
  height: 32,
  borderRadius: 8,
  cursor: 'pointer',
  fontSize: 14,
};
