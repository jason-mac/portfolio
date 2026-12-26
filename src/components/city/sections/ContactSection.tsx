import { CONTACT, isMail } from '../../../content/profile';
import { Section } from './parts';

export default function ContactSection() {
  return (
    <Section sec="contact" place="I/O Harbor">
      <p>Every packet leaves the chip through the I/O ring. Pick a pier.</p>
      <div className="links">
        {CONTACT.map((c) => {
          const mail = isMail(c.href);
          return (
            <a
              key={c.label}
              href={c.href}
              target={mail ? undefined : '_blank'}
              rel={mail ? undefined : 'noopener'}
            >
              <b>{c.label}</b>
              <span>{c.text}</span>
              <i>{mail ? '→' : '↗'}</i>
            </a>
          );
        })}
      </div>
    </Section>
  );
}
