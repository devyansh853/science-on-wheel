import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { PageHero, Panel } from '../components/Studio';
import '../styles/engagement.css';

export default function VerifyCertificate() {
  const { code } = useParams();
  const [record, setRecord] = useState<{ valid: boolean; title: string; issuedAt: string; revokedAt: string | null } | null>(null);
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; setLoading(true); setError(''); setRecord(null); api.get(`/engagement/verify/${encodeURIComponent(code || '')}`).then(r => { if (active) setRecord(r.data); }).catch(e => { if (active) setError(e.response?.status === 404 ? 'This verification code was not found.' : 'Verification is temporarily unavailable. Please try again.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [code, retry]);
  return <main className="engagement eng-verifier"><PageHero eyebrow="Science on Wheel" title="Certificate verification" description="Check the current validity of an issued certificate. Participant identity is kept private." accent="green"/><Panel>{loading && <p role="status">Checking certificate…</p>}{error && <div role="alert"><p>{error}</p><button onClick={() => setRetry(x => x + 1)}>Try again</button></div>}{record && <><p className={record.valid ? 'eng-notice' : 'eng-error'} role="status">{record.valid ? 'Valid certificate' : 'Revoked certificate — no longer valid'}</p><h2>{record.title}</h2><dl><dt>Issued</dt><dd>{new Date(record.issuedAt).toLocaleDateString()}</dd>{record.revokedAt && <><dt>Revoked</dt><dd>{new Date(record.revokedAt).toLocaleDateString()}</dd></>}</dl></>}<a href="/">Science on Wheel home</a></Panel></main>;
}
