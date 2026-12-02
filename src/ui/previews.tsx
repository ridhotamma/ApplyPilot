import type { CvVersion, Profile } from '../lib/types';

function contactLine(profile: Profile): string {
  return [
    profile.email,
    profile.phone,
    profile.location,
    profile.links.linkedin,
    profile.links.portfolio,
  ]
    .filter(Boolean)
    .join('  ·  ');
}

export function CvPreview({
  profile,
  version,
}: {
  profile: Profile;
  version: CvVersion;
}) {
  const bulletsById = new Map(
    version.experience.map((item) => [item.id, item.bullets]),
  );

  return (
    <div className="paper">
      <h1>{profile.fullName || 'Your Name'}</h1>
      <div className="paper-headline">{version.headline || profile.headline}</div>
      <div className="paper-contact">{contactLine(profile)}</div>

      <h2>Summary</h2>
      <p>{version.summary}</p>

      {version.skills.length > 0 && (
        <>
          <h2>Skills</h2>
          <p>{version.skills.join('  ·  ')}</p>
        </>
      )}

      <h2>Experience</h2>
      {profile.experience.map((exp) => {
        const bullets =
          bulletsById.get(exp.id)?.length
            ? bulletsById.get(exp.id)!
            : exp.bullets;
        return (
          <div key={exp.id}>
            <div className="paper-role">
              <span>{exp.title}</span>
              <span>
                {exp.start} – {exp.end}
              </span>
            </div>
            <div className="paper-sub">
              {[exp.company, exp.location].filter(Boolean).join(' · ')}
            </div>
            <ul>
              {bullets.map((bullet, index) => (
                <li key={index}>{bullet}</li>
              ))}
            </ul>
          </div>
        );
      })}

      {profile.education.length > 0 && (
        <>
          <h2>Education</h2>
          {profile.education.map((edu) => (
            <div key={edu.id}>
              <div className="paper-role">
                <span>{edu.degree || edu.school}</span>
                <span>
                  {edu.start} – {edu.end}
                </span>
              </div>
              <div className="paper-sub">{edu.school}</div>
            </div>
          ))}
        </>
      )}

      {profile.certifications.length > 0 && (
        <>
          <h2>Certifications</h2>
          <ul>
            {profile.certifications.map((cert) => (
              <li key={cert.id}>
                {[cert.name, cert.issuer, cert.year].filter(Boolean).join(' · ')}
              </li>
            ))}
          </ul>
        </>
      )}

      {profile.languages.length > 0 && (
        <>
          <h2>Languages</h2>
          <p>
            {profile.languages
              .map((language) =>
                [language.name, language.level].filter(Boolean).join(' — '),
              )
              .join('  ·  ')}
          </p>
        </>
      )}
    </div>
  );
}

export function LetterPreview({
  profile,
  version,
}: {
  profile: Profile;
  version: CvVersion;
}) {
  const date = new Date().toLocaleDateString(
    version.language === 'id' ? 'id-ID' : 'en-GB',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );

  return (
    <div className="paper">
      <h1>{profile.fullName || 'Your Name'}</h1>
      <div className="paper-headline">{version.headline || profile.headline}</div>
      <div className="paper-contact">{contactLine(profile)}</div>
      <p style={{ color: '#4b5563', fontSize: 9 }}>{date}</p>
      <p style={{ fontWeight: 700 }}>
        Re: {version.headline || 'Application'}
      </p>
      <p>{version.coverLetter.greeting}</p>
      {version.coverLetter.paragraphs.map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
      <p style={{ whiteSpace: 'pre-line' }}>{version.coverLetter.closing}</p>
    </div>
  );
}
