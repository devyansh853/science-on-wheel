export type ReportMetadata = {
  id: string; month: string; kind: 'MONTHLY' | 'ON_DEMAND';
  periodStart: string; periodEnd: string; generatedAt: string;
};
export type ReportData = {
  schemaVersion: 1 | 2; title: string; timezone: 'Asia/Kolkata';
  period: { month: string; start: string; end: string; isPartial: boolean };
  generatedAt: string; trackingStartedAt: string | null;
  metrics: Record<'registeredUsers' | 'newUsers' | 'studentAccounts' | 'schoolAccounts' | 'loginEvents' | 'uniqueLoggedInUsers' | 'activeUsers' | 'gamePlayers' | 'gameAttempts' | 'quizAttempts' | 'feedbackCount' | 'pageViews' | 'visitsTotal' | 'completedVisits' | 'pendingRequests' | 'experimentsActive', number> & {
    averageGameScore: number | null; averageQuizPercent: number | null; averageFeedbackRating: number | null;
  };
  schools: Array<{ key: string; name: string; district: string; accounts: number; activeUsers: number; gamePlayers: number; gameAttempts: number; averageGameScore: number | null; quizAttempts: number; averageQuizPercent: number | null; feedbackCount: number; averageFeedbackRating: number | null; participationPercent: number; status: 'strong' | 'needs-support' | 'developing' | 'insufficient-data'; reason: string }>;
  pages: Array<{ path: string; views: number; uniqueVisitors: number }>;
  services: Array<{ name: string; rating: number | null; responses: number }>;
  recommendations: Array<{ priority: 'high' | 'medium' | 'low'; title: string; evidence: string; action: string }>;
  limitations: string[];
  cover?: { reportNumber: string; reportingPeriod: string; generatedBy: string; schools: string[]; districts: string[]; eventTitles: string[]; generatedAt: string };
  education?: { rosteredStudents: number; rosteredTeachers: number; participatingStudents: number; participatingTeachers: number; attendance: { total: number; present: number; absent: number; excused: number }; sessionCount: number; sessionParticipantCount: number; averageSessionDuration: number | null; averageEffectiveness: number | null };
  evidence?: { accounts: Array<{ id: string; name?: string; school: string; district: string; udiseCode?: string | null; status: string; createdAt: string }>; games: Array<{ id: string; userId: string; game: string; score: number; xpEarned: number; timeSpentSec: number; createdAt: string }>; quizzes: Array<{ id: string; userId: string; subject: string; score: number; total: number; percent: number | null; createdAt: string }>; feedback: Array<{ id: string; userId: string; role: string; overallRating: number; comments: string; createdAt: string }>; visits: Array<{ id: string; title: string; school: string; district: string; scheduledDate: string | null; status: string; requestedAt: string; updatedAt: string }>; attendance?: Array<{ id: string; eventTitle: string; participantName: string; kind: string; status: string; recordedAt: string }>; sessions?: Array<{ id: string; eventTitle: string; experimentName: string; subject: string; durationMins: number | null; effectiveness: number | null; participantCount: number; createdAt: string }> };
};
export type ReportSnapshot = ReportMetadata & { data: ReportData };
export const reportDate = (value: string) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value));
export const currentReportMonth = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  return `${parts.find(p => p.type === 'year')!.value}-${parts.find(p => p.type === 'month')!.value}`;
};
export const reportNumber = (value: number | null, suffix = '') => value == null ? 'No data' : `${value.toLocaleString('en-IN', { maximumFractionDigits: 1 })}${suffix}`;
export const reportError = (error: unknown, fallback: string) => {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  return typeof message === 'string' ? message : fallback;
};
