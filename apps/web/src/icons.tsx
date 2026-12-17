import star from './icons/star.svg?raw';
import sparkle from './icons/sparkle.svg?raw';
import sparkles from './icons/sparkles.svg?raw';
import flame from './icons/flame.svg?raw';
import ticket from './icons/ticket.svg?raw';
import gift from './icons/gift.svg?raw';
import trophy from './icons/trophy.svg?raw';
import zap from './icons/zap.svg?raw';
import crown from './icons/crown.svg?raw';
import medal from './icons/medal.svg?raw';
import coins from './icons/coins.svg?raw';
import wallet from './icons/wallet.svg?raw';
import house from './icons/house.svg?raw';
import compass from './icons/compass.svg?raw';
import userRound from './icons/user-round.svg?raw';
import award from './icons/award.svg?raw';
import partyPopper from './icons/party-popper.svg?raw';
import gem from './icons/gem.svg?raw';
import clover from './icons/clover.svg?raw';
import badgeCheck from './icons/badge-check.svg?raw';
import sun from './icons/sun.svg?raw';
import moon from './icons/moon.svg?raw';

const LUCIDE = {
  star,
  sparkle,
  sparkles,
  flame,
  ticket,
  gift,
  trophy,
  zap,
  crown,
  medal,
  coins,
  wallet,
  house,
  compass,
  'user-round': userRound,
  award,
  'party-popper': partyPopper,
  gem,
  clover,
  'badge-check': badgeCheck,
  sun,
  moon,
} as const;

export type IconName = keyof typeof LUCIDE;

export function Icon({ name, size = 18, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <span
      className={`icon ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: LUCIDE[name] }}
    />
  );
}

export function Moji({ name, size = 28, className = '' }: { name: string; size?: number; className?: string }) {
  return <img className={`moji ${className}`.trim()} src={`/moji/${name}.svg`} width={size} height={size} alt="" />;
}

const TWINKLES = [
  [6, 12], [18, 28], [31, 8], [44, 36], [57, 16], [72, 30], [86, 10],
  [12, 58], [27, 74], [49, 62], [66, 80], [81, 54], [91, 72], [8, 88],
  [38, 90], [74, 92], [53, 46], [22, 44],
];

export function SparkleField() {
  return (
    <div className="sparkle-field" aria-hidden>
      {TWINKLES.map(([left, top], i) => (
        <img
          key={`${left}-${top}`}
          className={`twinkle t${i % 5}`}
          src={i % 3 === 0 ? '/moji/sparkles.svg' : '/moji/star.svg'}
          alt=""
          style={{ left: `${left}%`, top: `${top}%`, width: i % 4 === 0 ? 18 : 12 }}
        />
      ))}
    </div>
  );
}

export function xpTrack(xp: number) {
  if (xp >= 150) return { pct: 100, next: 150, remain: 0 };
  if (xp >= 50) return { pct: Math.round(((xp - 50) / 100) * 100), next: 150, remain: 150 - xp };
  return { pct: Math.round((xp / 50) * 100), next: 50, remain: 50 - xp };
}
