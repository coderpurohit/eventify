import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Alert from '../../components/Alert';
import ErrorState from '../../components/ErrorState';
import EventImage from '../../components/EventImage';
import Field from '../../components/Field';
import Spinner, { PageSpinner } from '../../components/Spinner';
import { useToast } from '../../contexts/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFetch } from '../../hooks/useFetch';
import { ApiError, getErrorMessage } from '../../services/apiClient';
import { eventService } from '../../services/eventService';
import type { Category, EventPayload } from '../../types';
import { CATEGORIES, CATEGORY_META } from '../../utils/categories';
import { combineDateAndTime, formatNumber, toDateInputValue, toTimeInputValue } from '../../utils/format';

interface FormValues {
  eventCode: string;
  name: string;
  category: Category;
  venue: string;
  description: string;
  date: string;
  time: string;
  ticketPrice: string;
  availableSeats: string;
  imageUrl: string;
}

type Errors = Partial<Record<keyof FormValues, string>>;

const EMPTY: FormValues = {
  eventCode: '',
  name: '',
  category: 'CONCERT',
  venue: '',
  description: '',
  date: '',
  time: '19:00',
  ticketPrice: '',
  availableSeats: '',
  imageUrl: '',
};

/** Client-side checks that mirror the server rules, so people get instant feedback. */
function validate(values: FormValues, mode: 'create' | 'edit'): Errors {
  const errors: Errors = {};
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{2,19}$/.test(values.eventCode.trim())) errors.eventCode = 'Use 3-20 characters: letters, numbers and dashes';
  if (values.name.trim().length < 3) errors.name = 'Name must be at least 3 characters';
  if (values.venue.trim().length < 2) errors.venue = 'Venue is required';
  if (values.description.trim().length < 10) errors.description = 'Description must be at least 10 characters';

  if (!values.date) errors.date = 'Choose a date';
  else if (!values.time) errors.time = 'Choose a time';
  else if (mode === 'create' && new Date(`${values.date}T${values.time}`).getTime() <= Date.now()) errors.date = 'Event must be scheduled in the future';

  const price = Number(values.ticketPrice);
  if (values.ticketPrice === '' || !Number.isFinite(price) || price < 0) errors.ticketPrice = 'Enter a price of 0 or more';
  else if (Math.abs(price * 100 - Math.round(price * 100)) > 1e-6) errors.ticketPrice = 'Use at most 2 decimal places';

  if (mode === 'create') {
    const seats = Number(values.availableSeats);
    if (values.availableSeats === '' || !Number.isInteger(seats) || seats < 0) errors.availableSeats = 'Enter a whole number of seats (0 or more)';
  }

  if (values.imageUrl.trim()) {
    try {
      const url = new URL(values.imageUrl.trim());
      if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error();
    } catch {
      errors.imageUrl = 'Enter a valid image URL starting with https://';
    }
  }
  return errors;
}

export default function EventFormPage() {
  const { id } = useParams();
  const mode = id ? 'edit' : 'create';
  useDocumentTitle(mode === 'edit' ? 'Edit event' : 'Create event');
  const navigate = useNavigate();
  const toast = useToast();

  const existing = useFetch(async () => (id ? eventService.get(id) : null), [id]);
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Fill the form once the event to edit has loaded.
  useEffect(() => {
    const event = existing.data;
    if (!event) return;
    setValues({
      eventCode: event.eventCode,
      name: event.name,
      category: event.category,
      venue: event.venue,
      description: event.description,
      date: toDateInputValue(event.dateTime),
      time: toTimeInputValue(event.dateTime),
      ticketPrice: String(Number(event.ticketPrice)),
      availableSeats: String(event.availableSeats),
      imageUrl: event.imageUrl ?? '',
    });
  }, [existing.data]);

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validate(values, mode);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    const payload: EventPayload = {
      eventCode: values.eventCode.trim().toUpperCase(),
      name: values.name.trim(),
      description: values.description.trim(),
      venue: values.venue.trim(),
      category: values.category,
      dateTime: combineDateAndTime(values.date, values.time),
      ticketPrice: Number(values.ticketPrice),
      ...(values.imageUrl.trim() ? { imageUrl: values.imageUrl.trim() } : {}),
    };

    setSaving(true);
    try {
      if (mode === 'create') {
        await eventService.create({ ...payload, availableSeats: Number(values.availableSeats) });
        toast.success(`Created “${payload.name}”`);
      } else {
        await eventService.update(id!, payload);
        toast.success('Event updated');
      }
      navigate('/admin/events');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUPLICATE_EVENT_CODE') {
        setErrors({ eventCode: 'This event code is already used by another event' });
      } else if (err instanceof ApiError && err.details.length > 0) {
        // Show server-side validation messages next to the matching fields.
        const fieldMap: Record<string, keyof FormValues> = { dateTime: 'date' };
        const next: Errors = {};
        for (const detail of err.details) {
          const key = (fieldMap[detail.field] ?? detail.field) as keyof FormValues;
          if (key in values) next[key] = detail.message;
        }
        setErrors(next);
        if (Object.keys(next).length === 0) setFormError(err.message);
      } else {
        setFormError(getErrorMessage(err));
      }
      setSaving(false);
    }
  }

  if (mode === 'edit' && existing.error) return <ErrorState message={existing.error} onRetry={existing.reload} />;
  if (mode === 'edit' && !existing.data) return <PageSpinner />;

  const invalid = (key: keyof FormValues) => (errors[key] ? 'input input-error' : 'input');

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/admin/events" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to events
      </Link>
      <h1 className="text-2xl font-semibold text-ink">{mode === 'edit' ? 'Edit event' : 'Create event'}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {mode === 'edit' ? 'Update the details below. Existing bookings keep the price they were made at.' : 'Fill in the details to publish a new event.'}
      </p>

      <form onSubmit={handleSubmit} noValidate className="card mt-6 space-y-6 p-6">
        {formError && <Alert>{formError}</Alert>}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Event name" required error={errors.name}>
            <input type="text" value={values.name} onChange={(e) => set('name', e.target.value)} placeholder="Midnight Echoes: Live Orchestra" className={invalid('name')} />
          </Field>
          <Field label="Event code" required error={errors.eventCode} hint="Unique identifier, for example CON-ORCH27">
            <input type="text" value={values.eventCode} onChange={(e) => set('eventCode', e.target.value.toUpperCase())} placeholder="CON-ORCH27" className={`${invalid('eventCode')} font-mono`} />
          </Field>
          <Field label="Category" required>
            <select value={values.category} onChange={(e) => set('category', e.target.value as Category)} className="input">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_META[c].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Venue" required error={errors.venue}>
            <input type="text" value={values.venue} onChange={(e) => set('venue', e.target.value)} placeholder="NSCI Dome, Mumbai" className={invalid('venue')} />
          </Field>
        </div>

        <Field label="Description" required error={errors.description}>
          <textarea rows={5} value={values.description} onChange={(e) => set('description', e.target.value)} placeholder="What should people know about this event?" className={invalid('description')} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date" required error={errors.date}>
            <input type="date" value={values.date} onChange={(e) => set('date', e.target.value)} className={invalid('date')} />
          </Field>
          <Field label="Time" required error={errors.time}>
            <input type="time" value={values.time} onChange={(e) => set('time', e.target.value)} className={invalid('time')} />
          </Field>
          <Field label="Ticket price (₹)" required error={errors.ticketPrice}>
            <input type="number" min={0} step="0.01" inputMode="decimal" value={values.ticketPrice} onChange={(e) => set('ticketPrice', e.target.value)} placeholder="1499" className={invalid('ticketPrice')} />
          </Field>
          {mode === 'create' ? (
            <Field label="Available seats" required error={errors.availableSeats}>
              <input type="number" min={0} step={1} inputMode="numeric" value={values.availableSeats} onChange={(e) => set('availableSeats', e.target.value)} placeholder="500" className={invalid('availableSeats')} />
            </Field>
          ) : (
            <Field label="Available seats" hint="Use “Add seats” on the events list to change this.">
              <input type="text" value={formatNumber(Number(values.availableSeats))} readOnly disabled className="input" />
            </Field>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
          <Field label="Cover image URL" error={errors.imageUrl} hint="Optional. Use a wide landscape photo (https link).">
            <input type="url" value={values.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} placeholder="https://…" className={invalid('imageUrl')} />
          </Field>
          <div>
            <p className="label">Preview</p>
            <EventImage key={values.imageUrl} src={values.imageUrl.trim() || null} alt="Cover preview" category={values.category} className="aspect-[16/10] w-full rounded-lg border border-line" />
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
          <Link to="/admin/events" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Spinner className="h-4 w-4" label="Saving" />}
            {saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </div>
  );
}
