import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth, applyTheme } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { useRouter } from '../lib/router';
import { humanise } from '../lib/format';
import { checkConfirm, checkEmail, checkName, checkPassword, checkUsername } from '../lib/rules';
import { Button, Card, Checkbox, ErrorNote, Input, Loading, Modal, PageHeader, Select, useToast } from '../components/ui';

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

function Account({ s, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: s.account.name, username: s.account.username, email: s.account.email });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    const fe = clean({ name: checkName(form.name), username: checkUsername(form.username), email: checkEmail(form.email) });
    setErrors(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    try {
      await api.patch('/settings/account', form);
      toast('Account updated.', { tone: 'ok' });
      onSaved();
    } catch (err) {
      setErrors(err.fields || {});
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Account">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Input label="Full name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={errors.name} className="sm:col-span-2" />
        <Input label="Username" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} error={errors.username} />
        <Input label="Email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} error={errors.email} />
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" loading={busy}>
            Save account
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Password() {
  const toast = useToast();
  const blank = { current_password: '', password: '', confirm_password: '' };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const on = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    const fe = clean({
      current_password: form.current_password ? null : 'Enter your current password.',
      password: checkPassword(form.password),
      confirm_password: checkConfirm(form.password, form.confirm_password),
    });
    setErrors(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    try {
      await api.post('/auth/password', form);
      setForm(blank);
      toast('Password updated.', { tone: 'ok' });
    } catch (err) {
      setErrors(err.fields || {});
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Password">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-3" noValidate>
        <Input label="Current password" type="password" autoComplete="current-password" value={form.current_password} onChange={on('current_password')} error={errors.current_password} />
        <Input label="New password" type="password" autoComplete="new-password" value={form.password} onChange={on('password')} error={errors.password} />
        <Input label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm_password} onChange={on('confirm_password')} error={errors.confirm_password} />
        <div className="flex justify-end sm:col-span-3">
          <Button type="submit" loading={busy}>
            Update password
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Preferences({ s, onSaved }) {
  const toast = useToast();
  const [target, setTarget] = useState(String(s.attendance_target));
  const [targetError, setTargetError] = useState(null);
  useEffect(() => {
    setTarget(String(s.attendance_target));
  }, [s.attendance_target]);

  const patch = async (body, message = 'Preferences saved.') => {
    try {
      await api.patch('/settings/preferences', body);
      if (body.theme) applyTheme(body.theme);
      toast(message, { tone: 'ok' });
      onSaved();
    } catch (err) {
      toast(err.fields?.attendance_target || err.message, { tone: 'risk' });
    }
  };

  return (
    <Card title="Preferences">
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Theme" value={s.theme} onChange={(e) => patch({ theme: e.target.value })}>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </Select>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(target);
            if (!(v >= 50 && v <= 100)) return setTargetError('Target must be between 50 and 100.');
            setTargetError(null);
            patch({ attendance_target: v }, 'Attendance target updated.');
          }}
        >
          <Input label="Attendance target %" type="number" min="50" max="100" value={target} onChange={(e) => setTarget(e.target.value)} error={targetError} className="flex-1" />
          <Button type="submit" variant="secondary" disabled={Number(target) === s.attendance_target}>
            Save
          </Button>
        </form>
        <Select label="Lyra response length" value={s.lyra.response_length} onChange={(e) => patch({ lyra_response_length: e.target.value }, 'Lyra will use this length from now on.')} hint="Applies to cards, chat and summaries.">
          <option value="short">Short</option>
          <option value="detailed">Detailed</option>
        </Select>
        <div className="flex items-end pb-2">
          <Checkbox label="Show Lyra cards expanded" checked={s.lyra.cards_expanded} onChange={(e) => patch({ lyra_cards_expanded: e.target.checked })} />
        </div>
      </div>
    </Card>
  );
}

function Export() {
  const toast = useToast();
  const ds = useApi('/settings/export/datasets');
  const [busy, setBusy] = useState(null);
  const download = async (d) => {
    setBusy(d);
    try {
      await api.download(`/settings/export?dataset=${d}`, `vantage-${d}.csv`);
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card title="Export your data" subtitle="Download any part of your data as CSV.">
      {ds.loading ? (
        <Loading />
      ) : (
        <div className="flex flex-wrap gap-2">
          {(ds.data?.datasets || []).map((d) => (
            <Button key={d} size="sm" variant="secondary" loading={busy === d} onClick={() => download(d)}>
              {humanise(d)}
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}

function DeleteAccount() {
  const { clearSession } = useAuth();
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ password: '', confirmation: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post('/settings/delete-account', form);
      clearSession();
      navigate('/signin', { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Delete account" subtitle="Permanently removes your account and every record, assessment and conversation.">
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Delete your account?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={busy} disabled={form.confirmation !== 'DELETE' || !form.password}>
              Delete permanently
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">This cannot be undone. Export anything you want to keep first.</p>
          <ErrorNote error={error} />
          <Input label="Password" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} error={errors.password} />
          <Input label="Type DELETE to confirm" value={form.confirmation} onChange={(e) => setForm((f) => ({ ...f, confirmation: e.target.value }))} error={errors.confirmation} />
        </div>
      </Modal>
    </Card>
  );
}

export default function Settings() {
  const { reloadMe } = useAuth();
  const s = useApi('/settings');
  if (s.loading && !s.data) return <Loading label="Loading settings" />;
  if (s.error && !s.data) return <ErrorNote error={s.error} onRetry={s.reload} />;
  const saved = () => {
    s.reload();
    reloadMe();
  };
  return (
    <>
      <PageHeader title="Settings" />
      <div className="flex flex-col gap-4">
        <Account key={`${s.data.account.username}-${s.data.account.email}`} s={s.data} onSaved={saved} />
        <Password />
        <Preferences s={s.data} onSaved={saved} />
        <Export />
        <DeleteAccount />
      </div>
    </>
  );
}
