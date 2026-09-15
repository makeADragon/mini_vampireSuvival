import { SKILL_DEFINITIONS } from '../data/skills';
import type { RuntimeHud } from '../types';

interface HudOverlayProps {
  hud: RuntimeHud;
  onPause: () => void;
  onInventory: () => void;
}

const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

export default function HudOverlay({ hud, onPause, onInventory }: HudOverlayProps) {
  const hpPercent = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const xpPercent = Math.max(0, Math.min(100, (hud.xp / hud.xpToNext) * 100));
  return (
    <div className="hud-layer">
      <div className="hud-topline">
        <div className="hud-brand"><span className="brand-mark">✦</span> ASHEN EXPANSE</div>
        <div className="hud-stat-strip">
          <span>난이도 <b>{hud.difficulty}</b></span>
          <span>웨이브 <b>{hud.wave}</b></span>
          <span>처치 <b>{hud.kills}</b></span>
          <span className={hud.bossActive ? 'boss-live' : ''}>{hud.bossActive ? 'BOSS ACTIVE' : formatTime(hud.elapsed)}</span>
        </div>
        <div className="hud-actions">
          <button className="hud-button" onClick={onInventory}>장비 <kbd>I</kbd></button>
          <button className="hud-button" onClick={onPause}>일시정지 <kbd>ESC</kbd></button>
        </div>
      </div>
      <div className="hud-vitals">
        <div className="vital-row"><span className="vital-label">HP</span><div className="meter hp-meter"><span style={{ width: `${hpPercent}%` }} /></div><strong>{Math.ceil(hud.hp)} / {Math.ceil(hud.maxHp)}</strong></div>
        <div className="vital-row"><span className="vital-label">LV {hud.level}</span><div className="meter xp-meter"><span style={{ width: `${xpPercent}%` }} /></div><strong>{Math.floor(hud.xp)} / {hud.xpToNext}</strong></div>
      </div>
      <div className="hud-bottom">
        <div className="hud-skill-row">
          {hud.skills.map((skill, index) => {
            const definition = SKILL_DEFINITIONS[skill.id];
            const cooling = skill.cooldownRemaining > 0;
            return (
              <div className={`hud-skill ${cooling ? 'is-cooling' : ''}`} key={skill.id} style={{ '--skill-color': skill.color } as React.CSSProperties} title={definition.description}>
                <span className="skill-hotkey">{skill.id === 'dodge' ? 'SPACE' : index + 1}</span>
                <span className="skill-glyph">{skill.label.slice(0, 1)}</span>
                <span className="skill-label">{skill.label}</span>
                <span className="skill-level">{skill.level}</span>
                {cooling && <span className="skill-cooldown">{skill.cooldownRemaining.toFixed(1)}</span>}
              </div>
            );
          })}
        </div>
        <div className="dodge-readout"><span className="dodge-icon">↯</span><b>{hud.dodgeCharges}</b><span>/ {hud.dodgeMaxCharges} 회피 충전</span></div>
      </div>
      {hud.notice && <div className="hud-notice">{hud.notice}</div>}
    </div>
  );
}
