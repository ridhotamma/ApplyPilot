import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { CoverLetterDocument, CvDocument, Profile } from '~/lib/types';

function contactLine(profile: Profile): string {
  return [
    profile.email,
    profile.phone,
    profile.location,
    profile.links.linkedin,
    profile.links.portfolio,
  ]
    .filter(Boolean)
    .join(' | ');
}

const paperSx = {
  p: 3,
  border: 1,
  borderColor: '#e4e4e7',
  borderRadius: 1.5,
  bgcolor: '#ffffff',
  color: '#111827',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: '10.5px',
  lineHeight: 1.45,
  letterSpacing: 0,
} as const;

const sectionTitleSx = {
  m: 0,
  mt: 1.5,
  mb: 0.75,
  pb: 0.25,
  borderBottom: 1,
  borderColor: '#d1d5db',
  color: '#374151',
  fontSize: '9px',
  fontWeight: 700,
  letterSpacing: '0.07em',
  textTransform: 'uppercase',
} as const;

const bodyTextSx = {
  m: 0,
  mb: 0.75,
  fontSize: '10.5px',
  lineHeight: 1.45,
} as const;

function PaperHeader({
  profile,
  headline,
}: {
  profile: Profile;
  headline?: string;
}) {
  return (
    <>
      <Typography
        component="h1"
        sx={{
          m: 0,
          mb: 0.25,
          color: '#111827',
          fontSize: '20px',
          fontWeight: 700,
          letterSpacing: '-0.02em',
        }}
      >
        {profile.fullName || 'Your Name'}
      </Typography>
      <Typography
        sx={{
          mb: 0.75,
          color: '#4b5563',
          fontSize: '11px',
          lineHeight: 1.4,
        }}
      >
        {headline || profile.headline}
      </Typography>
      <Typography
        sx={{
          mb: 1.5,
          pb: 1,
          borderBottom: 1,
          borderColor: '#111827',
          color: '#4b5563',
          fontSize: '8.5px',
          lineHeight: 1.4,
        }}
      >
        {contactLine(profile)}
      </Typography>
    </>
  );
}

export function CvPreview({
  profile,
  version,
}: {
  profile: Profile;
  version: CvDocument;
}) {
  const bulletsById = new Map(
    version.experience.map((item) => [item.id, item.bullets]),
  );

  return (
    <Box sx={paperSx}>
      <PaperHeader profile={profile} headline={version.headline} />

      <Typography component="h2" sx={sectionTitleSx}>
        Summary
      </Typography>
      <Typography sx={bodyTextSx}>{version.summary}</Typography>

      {version.skills.length > 0 && (
        <>
          <Typography component="h2" sx={sectionTitleSx}>
            Skills
          </Typography>
          <Typography sx={bodyTextSx}>{version.skills.join(', ')}</Typography>
        </>
      )}

      <Typography component="h2" sx={sectionTitleSx}>
        Experience
      </Typography>
      {profile.experience.map((exp) => {
        const bullets = bulletsById.get(exp.id)?.length
          ? bulletsById.get(exp.id)!
          : exp.bullets;
        return (
          <Box key={exp.id}>
            <Stack
              direction="row"
              spacing={1.25}
              sx={{
                justifyContent: 'space-between',
                mt: 1,
                fontSize: '10.5px',
                fontWeight: 700,
              }}
            >
              <Typography component="span" sx={{ fontSize: '10.5px', fontWeight: 700 }}>
                {exp.title}
              </Typography>
              <Typography component="span" sx={{ fontSize: '10.5px', fontWeight: 700 }}>
                {[exp.start, exp.end].filter(Boolean).join(' - ')}
              </Typography>
            </Stack>
            <Typography
              sx={{
                mb: 0.25,
                color: '#4b5563',
                fontSize: '9.5px',
                lineHeight: 1.4,
              }}
            >
              {[exp.company, exp.location].filter(Boolean).join(', ')}
            </Typography>
            <Box component="ul" sx={{ m: 0, mt: 0.25, mb: 1, pl: 2 }}>
              {bullets.map((bullet, index) => (
                <Typography
                  key={index}
                  component="li"
                  sx={{ mb: 0.25, fontSize: '10.5px' }}
                >
                  {bullet}
                </Typography>
              ))}
            </Box>
          </Box>
        );
      })}

      {profile.education.length > 0 && (
        <>
          <Typography component="h2" sx={sectionTitleSx}>
            Education
          </Typography>
          {profile.education.map((edu) => (
            <Box key={edu.id}>
              <Stack
                direction="row"
                spacing={1.25}
                sx={{
                  justifyContent: 'space-between',
                  mt: 1,
                  fontSize: '10.5px',
                  fontWeight: 700,
                }}
              >
                <Typography component="span" sx={{ fontSize: '10.5px', fontWeight: 700 }}>
                  {edu.degree || edu.school}
                </Typography>
                <Typography component="span" sx={{ fontSize: '10.5px', fontWeight: 700 }}>
                  {edu.start} – {edu.end}
                </Typography>
              </Stack>
              <Typography
                sx={{
                  mb: 0.25,
                  color: '#4b5563',
                  fontSize: '9.5px',
                  lineHeight: 1.4,
                }}
              >
                {edu.school}
              </Typography>
            </Box>
          ))}
        </>
      )}

      {profile.certifications.length > 0 && (
        <>
          <Typography component="h2" sx={sectionTitleSx}>
            Certifications
          </Typography>
          <Box component="ul" sx={{ m: 0, mt: 0.25, mb: 1, pl: 2 }}>
            {profile.certifications.map((cert) => (
              <Typography
                key={cert.id}
                component="li"
                sx={{ mb: 0.25, fontSize: '10.5px' }}
              >
                {[cert.name, cert.issuer, cert.year].filter(Boolean).join(', ')}
              </Typography>
            ))}
          </Box>
        </>
      )}

      {profile.languages.length > 0 && (
        <>
          <Typography component="h2" sx={sectionTitleSx}>
            Languages
          </Typography>
          <Typography sx={bodyTextSx}>
            {profile.languages
              .map((language) =>
                language.level
                  ? `${language.name} (${language.level})`
                  : language.name,
              )
              .join(', ')}
          </Typography>
        </>
      )}
    </Box>
  );
}

export function LetterPreview({
  profile,
  letter,
  headline,
}: {
  profile: Profile;
  letter: CoverLetterDocument;
  headline?: string;
}) {
  const date = new Date().toLocaleDateString(
    letter.language === 'id' ? 'id-ID' : 'en-GB',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );

  return (
    <Box sx={paperSx}>
      <PaperHeader profile={profile} headline={headline} />
      <Typography sx={{ ...bodyTextSx, color: '#4b5563', fontSize: '9px' }}>
        {date}
      </Typography>
      <Typography sx={{ ...bodyTextSx, fontWeight: 700 }}>
        Re: {headline || 'Application'}
      </Typography>
      <Typography sx={bodyTextSx}>{letter.greeting}</Typography>
      {letter.paragraphs.map((paragraph, index) => (
        <Typography key={index} sx={bodyTextSx}>
          {paragraph}
        </Typography>
      ))}
      <Typography sx={{ ...bodyTextSx, whiteSpace: 'pre-line' }}>
        {letter.closing}
      </Typography>
    </Box>
  );
}
