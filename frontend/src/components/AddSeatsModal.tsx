import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../services/apiClient';
import { eventService } from '../services/eventService';
import type { EventItem } from '../types';
import Alert from './Alert';
import Field from './Field';
import Modal from './Modal';
import Spinner from './Spinner';

interface Props {
  event: EventItem | null;
  onClose: () => void;
  onUpdated: (event: EventItem) => void;
}

export default function AddSeatsModal({ event, onClose, onUpdated }: Props) {
  const toast = useToast();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValue('');
    setError(null);
    setSaving(false);
  }, [event?.id]);

  const additional = Number(value);
  const valid = value !== '' && Number.isInteger(additional) && additional >= 1 && additional <= 100000;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!event) return;
    if (!valid) {
      setError('Enter a whole number between 1 and 100,000');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await eventService.addSeats(event.id, additional);
      toast.success(`Added ${additional} ${additional === 1 ? 'seat' : 'seats'} to ${event.name}`);
      onUpdated(updated);
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      open={event !== null}
      onClose={saving ? () => undefined : onClose}
      title="Add seats"
      description={event?.name}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="add-seats-form" className="btn-primary" disabled={saving || !valid}>
            {saving && <Spinner className="h-4 w-4" label="Saving" />}
            Confirm
          </button>
        </>
      }
    >
      {event && (
        <form id="add-seats-form" onSubmit={submit} noValidate className="space-y-5">
          {error && <Alert>{error}</Alert>}
          <div className="flex items-center justify-between rounded-lg bg-raised px-4 py-3 text-sm">
            <span className="text-ink-soft">Current available seats</span>
            <span className="text-lg font-semibold tabular-nums text-ink">{event.availableSeats.toLocaleString('en-IN')}</span>
          </div>
          <Field label="Additional seats" required>
            <input type="number" min={1} max={100000} step={1} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 50" className="input" />
          </Field>
          <div className="flex items-center justify-between rounded-lg border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-sm">
            <span className="text-brand-100">Updated availability</span>
            <span className="text-lg font-semibold tabular-nums text-brand-100">{(event.availableSeats + (valid ? additional : 0)).toLocaleString('en-IN')}</span>
          </div>
        </form>
      )}
    </Modal>
  );
}
