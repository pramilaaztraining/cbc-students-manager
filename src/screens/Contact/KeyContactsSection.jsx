/**
 * ============================================================================
 * @file KeyContactsSection.jsx
 * @description Deep-navy Key Contacts directory band inspired by academic
 *              seminary directories, tailored for Christ Bible College (CBC)
 *              with bilingual English & Telugu headings and direct contact links.
 *              Contains zero inline CSS and zero inline JSX arrow handlers.
 * ============================================================================
 */

import React from 'react';
import './KeyContactsSection.css';

const LEADERSHIP_CONTACTS = [
  {
    role: 'Office of the Principal • ప్రిన్సిపాల్ కార్యాలయం',
    value: 'Prof. Stephen Suresh Babu',
    href: 'tel:+918074852725',
  },
  {
    role: 'Admissions & Course Coordinator • అడ్మిషన్స్',
    value: '+91 8074852725',
    href: 'tel:+918074852725',
  },
  {
    role: 'Academic & Batch Coordination • బ్యాచ్ విభాగం',
    value: 'Prof. Rajshekar Sir',
    href: 'tel:+918885831588',
  },
  {
    role: 'General & Office Inquiries • సాధారణ విచారణ',
    value: 'cbc4abc@gmail.com',
    href: 'mailto:cbc4abc@gmail.com',
  },
];

const DEPARTMENT_CONTACTS = [
  {
    role: 'Online & Offline Bible Training (BTC) • బైబిల్ శిక్షణ',
    value: '+91 8885831588',
    href: 'tel:+918885831588',
  },
  {
    role: 'Prayer & Intercession Fellowship • ప్రార్థన విభాగం',
    value: 'cbc4abc@gmail.com',
    href: 'mailto:cbc4abc@gmail.com',
  },
  {
    role: 'Bangalore & Gauribidanur Campus • క్యాంపస్',
    value: 'Alkapura Gate, Karnataka',
    href: 'https://maps.google.com/?q=Yesu+Kristhana+Prathana+Mandhira',
  },
  {
    role: 'Jesus Christ Bible College (JCBC) • హైదరాబాద్ శాఖ',
    value: 'Hyderabad, Telangana',
    href: 'tel:+918074852725',
  },
];

export default function KeyContactsSection() {
  return (
    <section
      className="key-contacts-band"
      aria-labelledby="key-contacts-heading"
    >
      <div className="key-contacts-inner">
        {/* Centered Directory Header */}
        <div className="key-contacts-header">
          <span className="key-contacts-eyebrow">
            D I R E C T O R Y • ముఖ్య సంప్రదింపులు
          </span>
          <h2 id="key-contacts-heading" className="key-contacts-title">
            Key Contacts
          </h2>
          <div className="key-contacts-accent-line" aria-hidden="true" />
        </div>

        {/* Two-Column Directory Grid */}
        <div className="key-contacts-grid">
          {/* Left Column: Leadership & Administration */}
          <div className="key-contacts-column">
            <h3 className="key-contacts-col-title">
              Leadership &amp; Administration
            </h3>
            <ul className="key-contacts-list">
              {LEADERSHIP_CONTACTS.map((item) => (
                <li key={item.role} className="key-contacts-row">
                  <span className="key-contacts-role">{item.role}</span>
                  <a
                    href={item.href}
                    className="key-contacts-value"
                    target={item.href.startsWith('http') ? '_blank' : undefined}
                    rel={
                      item.href.startsWith('http')
                        ? 'noopener noreferrer'
                        : undefined
                    }
                  >
                    {item.value}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Column: Departments & Campuses */}
          <div className="key-contacts-column">
            <h3 className="key-contacts-col-title">
              Departments &amp; Campuses
            </h3>
            <ul className="key-contacts-list">
              {DEPARTMENT_CONTACTS.map((item) => (
                <li key={item.role} className="key-contacts-row">
                  <span className="key-contacts-role">{item.role}</span>
                  <a
                    href={item.href}
                    className="key-contacts-value"
                    target={item.href.startsWith('http') ? '_blank' : undefined}
                    rel={
                      item.href.startsWith('http')
                        ? 'noopener noreferrer'
                        : undefined
                    }
                  >
                    {item.value}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}