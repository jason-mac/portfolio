// Name and contact links: used by the home card, the panel and the piers in the 3D harbor.

export const NAME = 'Jason Mac';
export const EMAIL = 'jasonvanmac@gmail.com';
export const GITHUB = 'https://github.com/jason-mac';
export const LINKEDIN = 'https://linkedin.com/in/jasonvanmac';
export const RESUME = '/resume.pdf';
/** Shown in the home section and the education stats. */
export const GPA = '88.7%';

export interface ContactLink {
  label: string;
  href: string;
  /** What the panel's links list shows. */
  text: string;
  /** The shorter form on the pier's label in the harbor. */
  short: string;
}

/** One pier per link in the harbor, in this order. */
export const CONTACT: ContactLink[] = [
  { label: 'Email', href: `mailto:${EMAIL}`, text: EMAIL, short: EMAIL },
  {
    label: 'LinkedIn',
    href: LINKEDIN,
    text: 'linkedin.com/in/jasonvanmac',
    short: 'in/jasonvanmac',
  },
  {
    label: 'GitHub',
    href: GITHUB,
    text: 'github.com/jason-mac',
    short: 'jason-mac',
  },
  { label: 'Resume', href: RESUME, text: 'resume.pdf', short: 'resume.pdf' },
];

/** Mail opens in place; everything else opens in a new tab. */
export const isMail = (href: string) => href.startsWith('mailto:');
