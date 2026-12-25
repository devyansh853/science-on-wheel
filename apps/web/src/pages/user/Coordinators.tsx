import { Link } from 'react-router-dom';
import { SchoolCoordinatorsManager } from '../../components/SchoolCoordinatorsManager';
import { PageHero, Panel } from '../../components/Studio';
import { useAuth } from '../../lib/auth';
import '../../styles/operations.css';

export default function Coordinators() {
  const {user} = useAuth();
  return <div className="ops-page"><PageHero eyebrow="PEOPLE · SCHOOL COORDINATORS" title="Science is a team effort." description="Give teachers, lab assistants and coordinators their own school login. Keep your people connected to the same learning initiative." accent="violet" />
    <div className="ops-team-context"><div className="ops-school-mark" aria-hidden="true">S/W</div><div><span className="ops-kicker">YOUR SCHOOL</span><h2>{user?.schoolName || 'School name not provided'}</h2><p>{user?.udiseCode ? `UDISE ${user.udiseCode}` : 'Add school details to identify your team.'}</p></div><Link className="ops-link" to="/user/school-registration">Edit school profile →</Link></div>
    <SchoolCoordinatorsManager />
    <Panel title="Individual logins. A shared school."><div className="ops-guide-grid"><div><span className="ops-kicker">01 · CONTACT</span><h3>Identify your colleague</h3><p>Add their name, email address and optional phone number.</p></div><div><span className="ops-kicker">02 · ACCOUNT</span><h3>Create their login</h3><p>Choose a unique username and password for the new account.</p></div><div><span className="ops-kicker">03 · SCHOOL</span><h3>Carry school details forward</h3><p>New accounts receive the school information currently saved on your profile.</p></div></div></Panel>
  </div>;
}
