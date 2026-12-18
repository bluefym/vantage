import { useState } from 'react';
import { api } from '@/lib/api/client';
import { CAREER_SECTIONS, useDataChanged } from '@/lib/api/queries';
import { Button, Modal, useToast } from '@/components/app/kit';

const MESSAGE = { enrolled: 'Added to your learning list on Progress.', completed: 'Marked as completed.', dismissed: 'Dismissed. It will not be shown again.' };

/**
 * Records what the student does with an option, and offers to add a finished one to their
 * certifications. Nothing is added unless they press Add in the dialog.
 * Render `dialog` once wherever the hook is used.
 */
export function useRecommendationActions() {
  const toast = useToast();
  const changed = useDataChanged();
  const [busyId, setBusyId] = useState(null);
  const [offer, setOffer] = useState(null);
  const [adding, setAdding] = useState(false);

  const onEvent = async (item, event) => {
    if (event === 'viewed') return void api.post(`/recommendations/${item.id}/events`, { event }).catch(() => {});
    setBusyId(item.id);
    try {
      const r = await api.post(`/recommendations/${item.id}/events`, { event });
      if (r.offer_certification) setOffer(item);
      else toast(MESSAGE[event], { tone: 'ok' });
      changed(['/recommendations']);
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusyId(null);
    }
  };

  const add = async () => {
    setAdding(true);
    try {
      await api.post(`/certifications/from-recommendation/${offer.id}`, {});
      setOffer(null);
      toast('Added to your certifications.', { tone: 'ok' });
      changed(['/recommendations', '/career', '/dashboard', '/progress'], CAREER_SECTIONS);
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setAdding(false);
    }
  };

  const dialog = (
    <Modal
      open={Boolean(offer)}
      onClose={() => setOffer(null)}
      title="Add this to your certifications?"
      footer={
        <>
          <Button variant="secondary" onClick={() => setOffer(null)} disabled={adding}>
            Not now
          </Button>
          <Button onClick={add} loading={adding}>
            Add
          </Button>
        </>
      }
    >
      {offer && (
        <div className="flex flex-col gap-2 text-sm">
          <p>
            <span className="font-medium">{offer.title}</span> from {offer.provider} is marked as completed.
          </p>
          {offer.certificate_type === 'none' && <p className="text-muted-foreground">This option does not issue a certificate.</p>}
          <p className="text-muted-foreground">If you add it, you can fill in the issue date and credential link on Career Readiness.</p>
        </div>
      )}
    </Modal>
  );

  return { onEvent, busyId, dialog, offerToAdd: setOffer };
}
