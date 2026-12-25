import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SchoolCoordinatorsManager } from '../components/SchoolCoordinatorsManager';
import '../auth-design.css';
import { celebrate } from '../components/CompletionCelebrationHost';

const initialForm = {
  schoolName: '', udiseCode: '', schoolType: 'Government', board: 'State Board', medium: 'Marathi',
  establishedYear: '', cityVillage: '', district: '', state: '', pinCode: '', address: '',
  principalName: '', principalPhone: '', principalEmail: '', name: '', email: '', phone: '', username: '', password: ''
};
type FieldKey = keyof typeof initialForm;
type Field = { key: FieldKey; label: string; placeholder?: string; type?: string; options?: string[]; required?: boolean; minLength?: number; autoComplete?: string };
const schoolFields: Field[] = [
  { key: 'schoolName', label: 'Official school name', required: true, minLength: 2, placeholder: 'e.g. Ramdeobaba High School', autoComplete: 'organization' },
  { key: 'udiseCode', label: 'UDISE code', placeholder: '11-digit school code', required: true },
  { key: 'schoolType', label: 'School type', options: ['Government', 'Private Aided', 'Private Unaided', 'Autonomous', 'Other'], required: true },
  { key: 'board', label: 'Board of education', options: ['State Board', 'CBSE', 'ICSE', 'IB', 'Other'], required: true },
  { key: 'medium', label: 'Medium of instruction', options: ['Marathi', 'English', 'Hindi', 'Other'], required: true },
  { key: 'establishedYear', label: 'Established year', placeholder: 'e.g. 1998' },
  { key: 'state', label: 'State', autoComplete: 'off', required: true },
  { key: 'district', label: 'District', autoComplete: 'off', required: true },
  { key: 'cityVillage', label: 'City / village', placeholder: 'e.g. Nagpur', autoComplete: 'off', required: true },
  { key: 'pinCode', label: 'PIN code', placeholder: '6-digit PIN code', autoComplete: 'off', required: true },
  { key: 'address', label: 'Complete school address', placeholder: 'Street, area, and nearby landmark', autoComplete: 'off', required: true }
];
const principalFields: Field[] = [
  { key: 'principalName', label: 'Principal / head of school name', placeholder: 'Full name' },
  { key: 'principalPhone', label: 'Principal phone number', type: 'tel', placeholder: '+91 98765 43210' },
  { key: 'principalEmail', label: 'Principal email address', type: 'email', placeholder: 'principal@school.edu' }
];
const accountFields: Field[] = [
  { key: 'name', label: 'School representative / coordinator name', required: true, minLength: 2, autoComplete: 'name', placeholder: 'Full name' },
  { key: 'email', label: 'School contact email', required: true, type: 'email', autoComplete: 'email', placeholder: 'school@example.com' },
  { key: 'phone', label: 'School contact phone', type: 'tel', autoComplete: 'tel', placeholder: 'School or coordinator phone' },
  { key: 'username', label: 'Portal username', required: true, minLength: 3, autoComplete: 'username', placeholder: 'Choose a username' }
];
const steps = [
  { title: 'School details', desc: 'Tell us where discovery will happen.', fields: schoolFields },
  { title: 'Principal details', desc: 'Help our team connect with your head of school.', fields: principalFields },
  { title: 'Your account', desc: 'Your school’s contact details and portal access.', fields: accountFields },
  { title: 'Review & submit', desc: 'One last look before your journey begins.', fields: [] as Field[] }
];

export default function SchoolRegistration() {
  const { user, refresh } = useAuth();
  const [step, setStep] = useState(1);
  const [completed, setCompleted] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [suggestions,setSuggestions] = useState<{
    schools:{schoolName:string;district?:string;state?:string}[];
    govtSchools:{name:string;state:string;district?:string;category:string}[];
    stateGovtSchoolTemplates:Record<string,string[]>;
    commonGovtSchoolTemplates:string[];
    states:string[];
    districts:Record<string,string[]>;
    cities:Record<string,string[]>;
  }>({schools:[],govtSchools:[],stateGovtSchoolTemplates:{},commonGovtSchoolTemplates:[],states:[],districts:{},cities:{}});
  const [places, setPlaces] = useState<string[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [customCity, setCustomCity] = useState(false);
  useEffect(()=>{let active=true;api.get('/auth/registration-options').then(r=>{if(active)setSuggestions(r.data);}).catch(()=>{});return()=>{active=false;};},[]);
  useEffect(()=>{
    if(!form.state || !form.district){setPlaces([]);setPlacesLoading(false);return;}
    let active=true;
    setPlacesLoading(true);
    api.get('/auth/registration-places',{params:{state:form.state,district:form.district}})
      .then(r=>{if(active)setPlaces(Array.isArray(r.data?.places)?r.data.places:[]);})
      .catch(()=>{if(active)setPlaces([]);})
      .finally(()=>{if(active)setPlacesLoading(false);});
    return()=>{active=false;};
  },[form.state,form.district]);
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey | 'confirmation', string>>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstStepRender = useRef(true);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user || user.accountType === 'STUDENT') return;
    setForm(prev => {
      const next = { ...prev };
      for (const key of Object.keys(initialForm) as FieldKey[]) {
        if (key !== 'password') {
          const requiredForProfile = [...schoolFields, ...accountFields].some(field => field.key === key && field.required);
          // Do not let registration defaults hide incomplete data on an existing profile.
          next[key] = user[key] ?? (requiredForProfile ? '' : initialForm[key]);
        }
      }
      return next;
    });
  }, [user]);
  useEffect(() => {
    if (firstStepRender.current) { firstStepRender.current = false; return; }
    headingRef.current?.focus();
  }, [step]);
  useEffect(() => () => { if (redirectTimer.current) clearTimeout(redirectTimer.current); }, []);

  function change(key: FieldKey, value: string) {
    if (key === 'state') setCustomCity(false);
    if (key === 'district') setCustomCity(false);
    setForm(prev => {
      if (key === 'state') {
        const nextDistricts = suggestions.districts[value] || [];
        const keepDistrict = prev.district && nextDistricts.includes(prev.district);
        return { ...prev, state: value, district: keepDistrict ? prev.district : '', cityVillage: '' };
      }
      if (key === 'district') {
        return { ...prev, district: value, cityVillage: '' };
      }
      return { ...prev, [key]: value };
    });
    setFieldErrors(prev => ({
      ...prev,
      [key]: undefined,
      ...(key === 'state' ? { district: undefined, cityVillage: undefined } : key === 'district' ? { cityVillage: undefined } : {})
    }));
    setErrorMsg('');
    setSuccessMsg('');
    setCompleted(prev => Math.min(prev, step - 1));
  }

  function validate(target: number) {
    const errors: Partial<Record<FieldKey | 'confirmation', string>> = {};
    steps[target - 1].fields.forEach(field => {
      const value = form[field.key].trim();
      const required = field.required;
      if (required && !value) errors[field.key] = `${field.label} is required.`;
      else if (value && field.minLength && value.length < field.minLength) errors[field.key] = `Use at least ${field.minLength} characters.`;
      else if (value && field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[field.key] = 'Enter a valid email address.';
      else if (field.key === 'udiseCode' && value && !/^\d{11}$/.test(value)) errors[field.key] = 'UDISE code must contain exactly 11 digits.';
      else if (field.key === 'pinCode' && value && !/^\d{6}$/.test(value)) errors[field.key] = 'PIN code must contain exactly 6 digits.';
    });
    if (target === 3 && !user) {
      if (form.password.length < 6) errors.password = 'Use at least 6 characters for your password.';
      if (confirmation !== form.password || !confirmation) errors.confirmation = 'Enter the same password again.';
    }
    return errors;
  }

  function showErrors(errors: typeof fieldErrors, target: number) {
    setFieldErrors(errors);
    setStep(target);
    setErrorMsg(`Please fix ${Object.keys(errors).length} highlighted field${Object.keys(errors).length === 1 ? '' : 's'} before continuing.`);
    requestAnimationFrame(() => document.getElementById(`registration-${Object.keys(errors)[0]}`)?.focus());
  }

  function next(e: FormEvent) {
    e.preventDefault();
    const errors = validate(step);
    if (Object.keys(errors).length) { showErrors(errors, step); return; }
    setFieldErrors({});
    setErrorMsg('');
    setCompleted(prev => Math.max(prev, step));
    setStep(prev => prev + 1);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (loading || (!user && successMsg)) return;
    for (let target = 1; target <= 3; target++) {
      const errors = validate(target);
      if (Object.keys(errors).length) { showErrors(errors, target); return; }
    }
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    const payload = { ...form };
    for (const key of Object.keys(payload) as FieldKey[]) if (key !== 'password') payload[key] = payload[key].trim();
    try {
      if (user) {
        const { password: _password, ...profile } = payload;
        await api.put(`/users/${user.id}`, profile);
        await refresh();
        setSuccessMsg('Your school profile has been updated successfully.'); celebrate('School profile complete!', 'Your school information is ready for Science on Wheel planning.');
      } else {
        const { data } = await api.post('/auth/register-school', payload);
        localStorage.setItem('sow_token', data.token);
        localStorage.setItem('sow_user', JSON.stringify(data.user));
        setForm(prev => ({ ...prev, password: '' }));
        setConfirmation('');
        setSuccessMsg('Your school is registered! Opening your User Portal…'); celebrate('Welcome to Science on Wheel!', 'Your school registration is complete. Keep exploring and prepare for your first discovery.');
        redirectTimer.current = setTimeout(() => { window.location.href = '/user'; }, 1500);
      }
    } catch (err: any) {
      const issues = err.response?.data?.issues;
      if (Array.isArray(issues)) {
        const mapped: typeof fieldErrors = {};
        for (const issue of issues) { const key = issue.path?.[0] as FieldKey; if (key in initialForm) mapped[key] = issue.message || 'Check this field.'; }
        if (Object.keys(mapped).length) { showErrors(mapped, Object.keys(mapped).some(key => schoolFields.some(f => f.key === key)) ? 1 : 3); return; }
      }
      setErrorMsg(err.response?.data?.message || 'Unable to save your school details. Please try again.');
    } finally { setLoading(false); }
  }

  function renderField(field: Field) {
    const id = `registration-${field.key}`;
    const error = fieldErrors[field.key];
    const required = field.required;
    const props = {
      id, name: field.key, value: form[field.key], onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => change(field.key, e.target.value),
      'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined, required, disabled: loading
    };
    const isStateSelect = field.key === 'state' && suggestions.states.length > 0;
    const districtOptions = field.key === 'district' ? (suggestions.districts[form.state] || []) : [];
    const isDistrictSelect = field.key === 'district' && (districtOptions.length > 0 || !form.state);
    const isCitySelect = field.key === 'cityVillage' && (places.length > 0 || !form.district);
    const selectList = field.options || (isStateSelect ? suggestions.states : isDistrictSelect ? districtOptions : isCitySelect ? places : undefined);
    const schoolSuggestions = field.key === 'schoolName' ? [...new Set([
      ...suggestions.schools
        .filter(s => (!form.state || !s.state || s.state === form.state) && (!form.district || !s.district || s.district === form.district))
        .map(s => s.schoolName),
      ...suggestions.govtSchools
        .filter(s => (!form.state || s.state === form.state) && (!form.district || !s.district || s.district === form.district))
        .map(s => s.name),
      ...(form.district ? [
        ...(suggestions.stateGovtSchoolTemplates[form.state] || []).map(t => `${t}, ${form.district}`),
        ...suggestions.commonGovtSchoolTemplates.map(t => `${t}, ${form.district}`)
      ] : form.state ? [
        ...(suggestions.stateGovtSchoolTemplates[form.state] || []),
        ...suggestions.commonGovtSchoolTemplates
      ] : [
        ...suggestions.schools.map(s => s.schoolName),
        ...suggestions.govtSchools.map(s => s.name),
      ])
    ])] : [];
    const fieldHelp = field.key === 'schoolName'
      ? (form.district ? `Main & government schools in ${form.district} (${form.state}). Select a suggestion or type your official school name.` : 'Showing main & government schools. Select State & District to filter, or type your official school name.')
      : field.key === 'state'
        ? (suggestions.states.length ? `All ${suggestions.states.length} Indian states & union territories.` : 'Select your state or union territory.')
        : field.key === 'district'
          ? (form.state ? `${districtOptions.length} districts in ${form.state}.` : 'Select a state first to see all districts.')
          : field.key === 'cityVillage'
            ? (!form.district ? 'Select a district first to see its cities and villages.' : placesLoading ? `Loading cities & villages in ${form.district}…` : places.length ? `${places.length} cities & villages in ${form.district}. Choose "Other — enter manually" if not listed.` : 'Enter your city, town, or village name.')
            : undefined;
    const selectDisabled = loading || (field.key === 'district' && !form.state) || (field.key === 'cityVillage' && (!form.district || placesLoading));
    const selectValue = field.key === 'cityVillage' && customCity ? '__custom__' : form[field.key];
    return <div className={`sow-auth-field${field.key === 'address' ? ' sow-auth-full' : ''}`} key={field.key}>
      <label htmlFor={id}>{field.label}{required ? <span className="sow-auth-required"> *</span> : <span className="sow-auth-optional"> (optional)</span>}</label>
      {selectList ? <>
        <select
          {...props}
          value={selectValue}
          disabled={selectDisabled}
          onChange={e => {
            if (field.key === 'cityVillage' && e.target.value === '__custom__') {
              setCustomCity(true);
              setForm(prev => ({ ...prev, cityVillage: '' }));
              setFieldErrors(prev => ({ ...prev, cityVillage: undefined }));
              return;
            }
            if (field.key === 'cityVillage') setCustomCity(false);
            change(field.key, e.target.value);
          }}
        >
          {(!selectValue || (selectValue !== '__custom__' && !selectList.includes(selectValue))) && (
            <option value={selectValue}>
              {selectValue || (field.key === 'state' ? 'Select state / UT' : field.key === 'district' ? (form.state ? 'Select district' : 'Select state first') : field.key === 'cityVillage' ? (!form.district ? 'Select district first' : placesLoading ? 'Loading cities / villages…' : 'Select city / village') : 'Select an option')}
            </option>
          )}
          {selectList.map(option => <option key={option} value={option}>{option}</option>)}
          {field.key === 'cityVillage' && places.length > 0 && <option value="__custom__">Other — enter manually…</option>}
        </select>
        {field.key === 'cityVillage' && customCity && (
          <input
            id={`${id}-custom`}
            type="text"
            autoComplete="off"
            placeholder="Type your city, town, or village"
            value={form.cityVillage}
            disabled={loading}
            required={required}
            onChange={e => change('cityVillage', e.target.value)}
            style={{ marginTop: 8 }}
          />
        )}
      </>
        : field.key === 'address' ? <textarea {...props} rows={3} autoComplete={field.autoComplete} placeholder={field.placeholder} />
        : <input {...props} type={field.type || 'text'} list={field.key === 'schoolName' ? 'suggest-schoolName' : undefined} autoComplete={field.autoComplete} placeholder={field.placeholder} minLength={field.minLength} readOnly={!!user && field.key === 'username'} />}
      {field.key === 'schoolName' && <datalist id="suggest-schoolName">{schoolSuggestions.map(value=><option key={value} value={value}/>)}</datalist>}
      {fieldHelp && <small className="sow-auth-fine">{fieldHelp}</small>}
      {error && <span className="sow-auth-field-error" id={`${id}-error`}>{error}</span>}
    </div>;
  }

  const locked = loading || (!user && !!successMsg);
  const requiredFields = schoolFields.filter(field => field.required).concat(!user ? accountFields.filter(field => field.required) : []);
  const completedRequired = requiredFields.filter(field => {
    const value = form[field.key].trim();
    return value && (field.key !== 'udiseCode' || /^\d{11}$/.test(value)) && (field.key !== 'pinCode' || /^\d{6}$/.test(value));
  }).length;
  const completion = Math.round((completedRequired / requiredFields.length) * 100);
  const checklist = requiredFields.map(field => ({ label: field.label, complete: !!form[field.key].trim() }));
  const content = <div className="sow-auth-registration-card">
    <nav aria-label="Registration progress" className="sow-auth-steps"><ol>{steps.map((item, index) => <li key={item.title}><button type="button" className={`${step === index + 1 ? 'is-current' : ''} ${completed >= index + 1 ? 'is-complete' : ''}`} aria-current={step === index + 1 ? 'step' : undefined} disabled={locked || index + 1 > completed + 1} onClick={() => { setStep(index + 1); setErrorMsg(''); setFieldErrors({}); }}><span className="sow-auth-step-number">{completed >= index + 1 && step !== index + 1 ? '✓' : `0${index + 1}`}</span><span>{item.title}<small>Step {index + 1} of 4</small></span></button></li>)}</ol></nav>
    <div className="sow-auth-registration-body">
       <div className="sow-auth-section-heading"><span className="sow-auth-kicker">{user ? 'YOUR SCHOOL PROFILE' : 'SCHOOL REGISTRATION'} · STEP {step} OF 4</span><h2 ref={headingRef} tabIndex={-1}>{steps[step - 1].title}</h2><p>{steps[step - 1].desc}</p><div className="sow-auth-progress" aria-label={`Registration ${completion}% complete`}><span><strong>{completion}% complete</strong> · Required details</span><progress value={completion} max={100}>{completion}%</progress></div></div>
       {step === 1 && <aside className="sow-auth-checklist" aria-label="Required details checklist"><strong>Registration checklist</strong><ul>{checklist.map(item => <li key={item.label} className={item.complete ? 'is-complete' : ''}><span aria-hidden="true">{item.complete ? '✓' : '○'}</span>{item.label}</li>)}</ul></aside>}
       {step < 4 ? <form noValidate autoComplete="off" onSubmit={next} aria-busy={loading}>
         <p className="sow-auth-fine">Fields marked <span className="sow-auth-required">*</span> are required. We use these details to plan visits and contact your school. They are shared only with the Science on Wheel team; addresses and passwords are not saved automatically.</p>
        <div className="sow-auth-fields">{steps[step - 1].fields.map(renderField)}
          {step === 3 && !user && <>
            <div className="sow-auth-field"><label htmlFor="registration-password">Create password <span className="sow-auth-required">*</span></label><div className="sow-auth-password"><input id="registration-password" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={e => change('password', e.target.value)} autoComplete="new-password" required minLength={6} aria-invalid={!!fieldErrors.password} aria-describedby="registration-password-help" /><button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide passwords' : 'Show passwords'} aria-pressed={showPassword}>{showPassword ? 'Hide' : 'Show'}</button></div><span id="registration-password-help" className={fieldErrors.password ? 'sow-auth-field-error' : 'sow-auth-fine'}>{fieldErrors.password || 'At least 6 characters. Use a unique password.'}</span></div>
            <div className="sow-auth-field"><label htmlFor="registration-confirmation">Confirm password <span className="sow-auth-required">*</span></label><input id="registration-confirmation" name="confirmation" type={showPassword ? 'text' : 'password'} value={confirmation} onChange={e => { setConfirmation(e.target.value); setFieldErrors(prev => ({ ...prev, confirmation: undefined })); setCompleted(prev => Math.min(prev, 2)); }} autoComplete="new-password" required aria-invalid={!!fieldErrors.confirmation} aria-describedby={fieldErrors.confirmation ? 'registration-confirmation-error' : undefined} />{fieldErrors.confirmation && <span id="registration-confirmation-error" className="sow-auth-field-error">{fieldErrors.confirmation}</span>}</div>
          </>}
        </div>
         {errorMsg && <div className="sow-auth-message sow-auth-error" role="alert" aria-live="assertive"><strong>{errorMsg}</strong>{Object.keys(fieldErrors).length > 0 && <ul>{Object.entries(fieldErrors).map(([key, message]) => message && <li key={key}>{message}</li>)}</ul>}</div>}
        <div className="sow-auth-actions"><span>{step > 1 && <button className="sow-auth-secondary" type="button" onClick={() => { setStep(step - 1); setErrorMsg(''); setFieldErrors({}); }}>← Back</button>}</span><button className="sow-auth-primary" type="submit">{step === 3 ? 'Review registration' : 'Continue'} →</button></div>
        <p className="sow-auth-fine">Your details stay only in this form until you submit. Addresses and passwords are never saved automatically.</p>
      </form> : <form onSubmit={submit} aria-busy={loading}>
        <div className="sow-auth-review">{steps.slice(0, 3).map((section, index) => <section key={section.title}><header><h3>{section.title}</h3><button type="button" className="sow-auth-edit" disabled={locked} aria-label={`Edit ${section.title.toLowerCase()}`} onClick={() => setStep(index + 1)}>Edit ↗</button></header><dl>{section.fields.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{form[field.key].trim() || 'Not provided'}</dd></div>)}</dl></section>)}</div>
        {errorMsg && <div className="sow-auth-message sow-auth-error" role="alert">{errorMsg}</div>}
        {successMsg && <div className="sow-auth-message sow-auth-success" role="status">{successMsg}{!user && <a href="/user"> Open User Portal →</a>}</div>}
        <div className="sow-auth-actions"><button type="button" className="sow-auth-secondary" disabled={locked} onClick={() => setStep(3)}>← Back</button><button className="sow-auth-primary" type="submit" disabled={locked}>{loading ? 'Saving your school…' : user ? 'Save school profile →' : successMsg ? 'Registration complete ✓' : 'Confirm & register school →'}</button></div>
      </form>}
    </div>
  </div>;

  if (user?.accountType === 'STUDENT') return <Navigate to="/student" replace />;
  return <><div className={`sow-auth ${user ? 'sow-auth-registration-inline' : 'sow-auth-page sow-auth-registration-page'}`}>
    <div className="sow-auth-registration-wrap"><header className="sow-auth-registration-header"><div><span className="sow-auth-kicker">VIJNAN BHARATI · SCIENCE ON WHEEL</span><h1>{user ? 'Your school. Your discoveries.' : 'A small step for your school.'}<br /><em>{user ? 'Keep your profile up to date.' : 'A giant leap for curious minds.'}</em></h1><p>{user ? 'Manage the details that help us bring hands-on science to your students.' : 'Join the journey. Register your school for mobile laboratory visits and hands-on STEM learning.'}</p></div>{!user && <Link className="sow-auth-back" to="/">← Back to home</Link>}</header>
      {content}
      {!user && <p className="sow-auth-registration-footer">Already registered? <Link to="/login/user">Sign in to your school portal →</Link></p>}
    </div>
  </div>{user && <SchoolCoordinatorsManager />}</>;
}
