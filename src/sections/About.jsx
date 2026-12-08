import { PROFILE_DATA, isTodoValue } from '../data/portfolio';

export default function About({ accentColor = '#22d3ee' }) {
  const hasPortrait = !isTodoValue(PROFILE_DATA.portraitUrl);
  const hasSummary = !isTodoValue(PROFILE_DATA.summary);

  const facts = [
    { label: 'Institution', value: PROFILE_DATA.institution },
    { label: 'Location', value: PROFILE_DATA.location },
    { label: 'Expected Graduation', value: PROFILE_DATA.expectedGraduation },
    { label: 'Current CGPA', value: PROFILE_DATA.cgpa },
  ];

  return (
    <div className="space-y-5 text-sm leading-relaxed text-slate-200">
      <div className="flex items-start gap-4">
        {hasPortrait && (
          <img
            src={PROFILE_DATA.portraitUrl}
            alt={PROFILE_DATA.name}
            className="h-16 w-16 shrink-0 rounded-xl border border-white/15 object-cover"
          />
        )}
        <div>
          <h3 className="text-xl font-semibold tracking-tight text-white">
            {PROFILE_DATA.name}
          </h3>
          <p className="mt-1 text-sm font-medium" style={{ color: accentColor }}>
            {PROFILE_DATA.role}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
          Profile Brief
        </div>
        {hasSummary ? (
          <p className="mt-2 text-sm text-slate-200">{PROFILE_DATA.summary}</p>
        ) : (
          <p className="mt-2 text-sm text-slate-400">
            Personal overview — details coming soon.
          </p>
        )}
      </div>

      <div>
        <div className="mb-2.5 text-xs font-medium uppercase tracking-wider text-slate-400">
          Mission Dossier
        </div>
        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="rounded-xl border border-white/10 bg-slate-950/55 px-3.5 py-3"
            >
              <dt className="text-xs uppercase tracking-wider text-slate-400">
                {fact.label}
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-100">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
