import React, { useState, useEffect } from 'react';
import './FlashAnnouncement.css';
import { apiFetch, resolveApiUrl } from '../utils/api';

export default function FlashAnnouncement() {
  const [dynamicAnnouncements, setDynamicAnnouncements] = useState([]);

  useEffect(() => {
    let isMounted = true;

    const loadAnnouncements = async () => {
      try {
        const res = await apiFetch('/api/announcements');
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && Array.isArray(data)) {
          setDynamicAnnouncements(data);
        }
      } catch (_err) {
        // Silently keep static marquee announcements if backend is unreachable
      }
    };

    loadAnnouncements();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="flash-announcement-bar">
      <div className="flash-badge">🚨 ANNOUNCEMENT / ప్రకటన</div>
      <div className="flash-marquee-container">
        <div className="flash-marquee-content">
          <span>
            📖 10 వ బ్యాచ్ | FREE BIBLE ONLINE TRAINING COURSE 🎓 3 నెలల ఉచిత బైబిల్ కోర్స్ (Free Admission, Tuition Fee &amp; Books)! Online/Offline Classes. కేవలం 100 సీట్లు మాత్రమే! 📞 Contact: 8885831588 | 8074852725
          </span>
          <span>
            ✨ దేవుని వాక్యాన్ని లోతుగా నేర్చుకోండి! ముందుగా ప్రార్థించి ఈ అవకాశాన్ని ఉపయోగించుకోండి. 🙏 Share with others!
          </span>
          {dynamicAnnouncements.map((item, idx) => (
            <span key={item.name || idx}>
              📌{' '}
              {item.url ? (
                <a
                  href={resolveApiUrl(item.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flash-announcement-link"
                >
                  {item.name}
                </a>
              ) : (
                item.name
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}