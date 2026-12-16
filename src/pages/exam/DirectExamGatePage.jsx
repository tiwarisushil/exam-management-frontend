import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { directExamApi } from '../../api/endpoints.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { useCountdownTo } from '../../features/attempts/useExamTimer.js';
import { button, card, input, muted, page, pageTitle } from '../../lib/ui.js';

export function DirectExamGatePage() {
  const { linkToken } = useParams();
  const navigate = useNavigate();
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const countdownTarget = session && (new Date(session.exam.scheduleStart) > new Date()
    ? session.exam.scheduleStart
    : session.exam.scheduleEnd);
  const countdown = useCountdownTo(countdownTarget, {
    enabled: Boolean(countdownTarget) && new Date(countdownTarget) > new Date(),
  });

  async function verify(event) {
    event.preventDefault();
    setBusy(true); setError(null);
    try {
      const { data } = await directExamApi.verify(linkToken, { registrationNumber, dateOfBirth });
      sessionStorage.setItem(`ems.direct-exam.${data.exam.id}`, data.accessToken);
      setSession(data);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function enter() {
    setBusy(true); setError(null);
    try {
      const { data } = await directExamApi.start(session.exam.id, session.accessToken);
      const attemptId = data.id ?? data.attemptId;
      sessionStorage.setItem(`ems.direct-attempt.${attemptId}`, session.accessToken);
      navigate(`/direct-attempts/${attemptId}`, { replace: true });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  const beforeOpen = session && new Date(session.exam.scheduleStart) > new Date();
  const afterClose = session && new Date(session.exam.scheduleEnd) < new Date();
  return (
    <main className={`${page} mx-auto max-w-2xl`}>
      <h1 className={pageTitle}>{session?.exam.title ?? 'Enter Exam'}</h1>
      {!session ? (
        <form className={card} onSubmit={verify}>
          <p className={muted}>Enter the registration number and date of birth provided by your school.</p>
          <Field label="Registration number">
            {(props) => <input {...props} className={input} value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} autoComplete="username" required />}
          </Field>
          <Field label="Date of birth">
            {(props) => <input {...props} className={input} type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} required />}
          </Field>
          {error && <ErrorNotice error={error} title="Could Not Verify Access" />}
          <button type="submit" className={button('primary')} disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
        </form>
      ) : (
        <section className={card}>
          <p>{beforeOpen ? `Exam opens in ${countdown.label}` : afterClose ? 'The exam window has closed.' : `Exam closes in ${countdown.label}`}</p>
          {error && <ErrorNotice error={error} title="Could Not Enter Exam" />}
          <button type="button" className={button('primary')} onClick={enter} disabled={busy || beforeOpen || afterClose}>
            {busy ? 'Opening…' : 'Enter exam'}
          </button>
        </section>
      )}
    </main>
  );
}
