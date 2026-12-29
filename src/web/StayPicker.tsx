import type { Option } from '../core/types';
import { useData } from './client';
import { Field, Load, useUi } from './ui';

export interface Stay { arrival: string; departure: string; guests: number; apartmentId: number | null }
interface Props { value: Stay; onChange: (s: Stay) => void }

/** Dates and guests on top, apartments with prices below. Prices always come from the server. */
export function StayPicker({ value, onChange, except = 0, fixed }: Props & { except?: number; fixed?: boolean }) {
  const { t } = useUi();
  const ready = value.arrival && value.departure > value.arrival && value.guests > 0;
  const options = useData<Option[]>(ready ? `/availability?arrival=${value.arrival}&departure=${value.departure}&guests=${value.guests}&except=${except}` : null);
  return (
    <>
      {!fixed && <div className="fields three">
        <Field label={t('Arrival')}><input type="date" required value={value.arrival} onChange={(e) => onChange({ ...value, arrival: e.target.value })} /></Field>
        <Field label={t('Departure')}><input type="date" required min={value.arrival} value={value.departure} onChange={(e) => onChange({ ...value, departure: e.target.value })} /></Field>
        <Field label={t('Guests')}><input type="number" inputMode="numeric" required min={1} max={20} value={value.guests || ''} onChange={(e) => onChange({ ...value, guests: Math.trunc(Number(e.target.value)) })} /></Field>
      </div>}
      {!ready ? <p className="none">{t('Choose dates to see free apartments.')}</p>
        : <Load from={options}>{(list) => <Options list={list} value={value} onChange={onChange} />}</Load>}
    </>
  );
}

function Options({ list, value, onChange }: Props & { list: Option[] }) {
  const { t, money } = useUi();
  const why = (o: Option) => o.why === 'taken' ? t('Taken') : o.why === 'small' ? t('Sleeps {n}', { n: o.apartment.max_guests }) : t('Minimum {n} nights', { n: o.apartment.min_nights });
  return (
    <fieldset className="options"><legend>{list.some((o) => o.free) ? t('Apartment') : t('Nothing is free for these dates. Try others.')}</legend>
      {list.map((o) => (
        <label key={o.apartment.id} className={o.free ? '' : 'off'}>
          <input type="radio" name="apartment" required disabled={!o.free} checked={o.free && value.apartmentId === o.apartment.id} onChange={() => onChange({ ...value, apartmentId: o.apartment.id })} />
          <span><strong>{o.apartment.name}</strong><small>{o.apartment.area}, {t('{n} bedrooms', { n: o.apartment.bedrooms })}</small></span>
          <span className="price">{o.free ? <>{money(o.total)}<small>{o.discount ? t('{n} nights, {d}% off', { n: o.nights, d: o.discount }) : t('{n} nights', { n: o.nights })}</small></> : <small>{why(o)}</small>}</span>
        </label>
      ))}
    </fieldset>
  );
}
