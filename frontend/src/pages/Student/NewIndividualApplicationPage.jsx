import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import RoleLayout from '../../layouts/RoleLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  createIndividualApplication,
  createIndividualDraft,
  fetchIndividualDraft,
  submitIndividualDraft,
  updateIndividualDraft,
} from '../../services/applications.js';
import { validateIndividualApplication, validateIndividualDraft } from '../../utils/individualApplicationValidation.js';

const initialForm = {
  eventName: '',
  eventType: '',
  organizer: '',
  eventLocation: '',
  startDate: '',
  endDate: '',
  purpose: '',
  description: '',
};

const fields = [
  { name: 'eventName', label: 'Event name', type: 'text' },
  { name: 'eventType', label: 'Event type', type: 'text' },
  { name: 'organizer', label: 'Organizer', type: 'text' },
  { name: 'eventLocation', label: 'Event location', type: 'text' },
  { name: 'startDate', label: 'Start date', type: 'date' },
  { name: 'endDate', label: 'End date', type: 'date' },
];

function NewIndividualApplicationPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const { applicationId } = useParams();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [isLoadingDraft, setIsLoadingDraft] = useState(Boolean(applicationId));
  const [draftLoadError, setDraftLoadError] = useState('');
  const busyRef = useRef(false);
  const hasFormData = Object.values(form).some((value) => value.trim());

  const loadDraft = async () => {
    if (!applicationId) return;
    setIsLoadingDraft(true);
    setDraftLoadError('');
    try {
      const draft = await fetchIndividualDraft(session.token, applicationId);
      setForm(Object.fromEntries(Object.keys(initialForm).map((field) => [field, draft[field] ?? ''])));
    } catch (error) {
      setDraftLoadError(error.response?.data?.message || 'We could not load this draft. Please try again.');
    } finally {
      setIsLoadingDraft(false);
    }
  };

  useEffect(() => { loadDraft(); }, [applicationId, session.token]);

  useEffect(() => {
    if (!hasFormData) return undefined;
    const warnBeforeLeaving = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [hasFormData]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setApiError('');
  };

  const handleCancel = () => {
    if (hasFormData && !window.confirm('Leave this form without saving your latest changes?')) return;
    navigate('/student');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busyRef.current) return;

    const validationErrors = validateIndividualApplication(form);
    setErrors(validationErrors);
    setApiError('');
    if (Object.keys(validationErrors).length > 0) return;

    busyRef.current = true;
    setIsBusy(true);
    setBusyAction('submitting');
    try {
      if (applicationId) {
        await updateIndividualDraft(session.token, applicationId, form);
        await submitIndividualDraft(session.token, applicationId);
      } else {
        await createIndividualApplication(session.token, form);
      }
      navigate('/student', { replace: true, state: { applicationSubmitted: true } });
    } catch (error) {
      const responseData = error.response?.data;
      const backendFieldErrors = Array.isArray(responseData?.errors)
        ? Object.fromEntries(responseData.errors.map(({ field, message }) => [field, message]))
        : {};
      setErrors((current) => ({ ...current, ...backendFieldErrors }));
      setApiError(responseData?.message || (error.response
        ? 'We could not submit your application. Please try again.'
        : 'Unable to reach the server. Check your connection and try again.'));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
      setBusyAction('');
    }
  };

  const handleSaveDraft = async () => {
    if (busyRef.current) return;
    const validationErrors = validateIndividualDraft(form);
    setErrors(validationErrors);
    setApiError('');
    if (Object.keys(validationErrors).length) return;
    busyRef.current = true;
    setIsBusy(true);
    setBusyAction('saving');
    try {
      if (applicationId) await updateIndividualDraft(session.token, applicationId, form);
      else await createIndividualDraft(session.token, form);
      navigate('/student', { replace: true, state: { draftSaved: true } });
    } catch (error) {
      setApiError(error.response?.data?.message || (error.response
        ? 'We could not save your draft. Please try again.'
        : 'Unable to reach the server. Check your connection and try again.'));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
      setBusyAction('');
    }
  };

  return (
    <RoleLayout>
      <div className="mx-auto max-w-3xl py-8 sm:py-10">
        <button
          className="mb-5 text-sm font-medium text-blue-700 hover:text-blue-900 focus:outline-none focus-visible:underline"
          onClick={handleCancel}
          type="button"
        >
          ← Back to dashboard
        </button>
        <header className="mb-7">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-blue-700">Individual application</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Request event permission</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Provide the event details below. Your request will be sent to your Teacher Guardian for review.</p>
        </header>

        {draftLoadError ? (
          <div className="rounded-xl border border-rose-200 bg-white p-6" role="alert">
            <p className="text-rose-800">{draftLoadError}</p>
            <button className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white" onClick={loadDraft} type="button">Try again</button>
          </div>
        ) : isLoadingDraft ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600" role="status">Loading your saved draft…</div>
        ) : <form className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8" onSubmit={handleSubmit} noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
            {fields.map(({ name, label, type }) => (
              <div key={name}>
                <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={name}>{label}</label>
                <input
                  aria-describedby={errors[name] ? `${name}-error` : undefined}
                  aria-invalid={Boolean(errors[name])}
                  className={`w-full rounded-lg border px-3.5 py-3 text-slate-900 outline-none transition focus:ring-4 disabled:bg-slate-50 ${errors[name] ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'}`}
                  disabled={isBusy}
                  id={name}
                  name={name}
                  onChange={handleChange}
                  required
                  type={type}
                  value={form[name]}
                />
                {errors[name] && <p className="mt-1.5 text-sm text-rose-700" id={`${name}-error`}>{errors[name]}</p>}
              </div>
            ))}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="purpose">Purpose</label>
            <textarea
              aria-describedby={errors.purpose ? 'purpose-error' : undefined}
              aria-invalid={Boolean(errors.purpose)}
              className={`min-h-28 w-full rounded-lg border px-3.5 py-3 text-slate-900 outline-none transition focus:ring-4 ${errors.purpose ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'}`}
              disabled={isBusy}
              id="purpose"
              name="purpose"
              onChange={handleChange}
              required
              value={form.purpose}
            />
            {errors.purpose && <p className="mt-1.5 text-sm text-rose-700" id="purpose-error">{errors.purpose}</p>}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="description">
              Description <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              className="min-h-24 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100"
              disabled={isBusy}
              id="description"
              name="description"
              onChange={handleChange}
              value={form.description}
            />
          </div>

          {apiError && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{apiError}</p>}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
            <button
              className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-60"
              disabled={isBusy}
              onClick={handleCancel}
              type="button"
            >
              Cancel
            </button>
            <button
              className="rounded-lg border border-blue-200 px-5 py-3 text-sm font-semibold text-blue-800 transition hover:bg-blue-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-60"
              disabled={isBusy}
              onClick={handleSaveDraft}
              type="button"
            >
              {busyAction === 'saving' ? 'Saving…' : 'Save as Draft'}
            </button>
            <button
              className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:bg-blue-400"
              disabled={isBusy}
              type="submit"
            >
              {busyAction === 'submitting' ? 'Submitting…' : 'Submit application'}
            </button>
          </div>
        </form>}
      </div>
    </RoleLayout>
  );
}

export default NewIndividualApplicationPage;
