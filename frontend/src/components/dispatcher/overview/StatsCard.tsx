import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type { StatTrend } from './types';

export interface StatsCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  trend?: StatTrend;
  href?: string;
}

export default function StatsCard({
  title,
  value,
  description,
  icon: Icon,
  iconColor = '#2563eb',
  iconBg = '#eff6ff',
  trend,
  href,
}: StatsCardProps) {
  const content = (
    <>
      <div className="dispatcher-stats-card__top">
        <div className="dispatcher-stats-card__info">
          <span className="dispatcher-stats-card__title">{title}</span>
          <div className="dispatcher-stats-card__value">{value}</div>
        </div>

        <div
          className="dispatcher-stats-card__icon-wrapper"
          style={{ backgroundColor: iconBg, color: iconColor }}
          aria-hidden="true"
        >
          <Icon size={18} strokeWidth={2.1} />
        </div>
      </div>

      <div className="dispatcher-stats-card__bottom">
        {trend && (
          <span
            className={`dispatcher-stats-card__trend ${trend.isPositive
              ? 'dispatcher-stats-card__trend--positive'
              : 'dispatcher-stats-card__trend--negative'
              }`}
          >
            {trend.isPositive ? (
              <ArrowUpRight size={13} aria-hidden="true" />
            ) : (
              <ArrowDownRight size={13} aria-hidden="true" />
            )}
            <span>{trend.value}</span>
          </span>
        )}
        <span className="dispatcher-stats-card__desc">
          {trend?.label ?? description}
        </span>
      </div>
    </>
  );

  if (href) {
    return (
      <Link href={href} className="dispatcher-stats-card dispatcher-stats-card--interactive">
        {content}
      </Link>
    );
  }

  return <article className="dispatcher-stats-card">{content}</article>;
}

