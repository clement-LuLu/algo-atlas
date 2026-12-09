import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

export type MagneticVariant = 'orange' | 'dark' | 'light' | 'ghostDark' | 'ghostLight';

interface SharedProps {
  children: React.ReactNode;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  variant?: MagneticVariant;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  active?: boolean;
}

type ButtonProps = SharedProps &
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type AnchorProps = SharedProps &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export type MagneticButtonProps = ButtonProps | AnchorProps;

const VARIANT_STYLES: Record<
  MagneticVariant,
  {
    base: string;
    curtain: string;
    hoverText: string;
  }
> = {
  orange: {
    base: 'border-[#FF4D00] bg-[#FF4D00] text-[#050507]',
    curtain: 'bg-[#F5F4F0]',
    hoverText: 'text-[#050507]',
  },
  dark: {
    base: 'border-[#0A0A0D] bg-[#0A0A0D] text-[#F5F4F0]',
    curtain: 'bg-[#FF4D00]',
    hoverText: 'text-[#050507]',
  },
  light: {
    base: 'border-[#F5F4F0] bg-[#F5F4F0] text-[#050507]',
    curtain: 'bg-[#FF4D00]',
    hoverText: 'text-[#050507]',
  },
  ghostDark: {
    base: 'border-white/[0.16] bg-white/[0.03] text-[#F5F4F0]',
    curtain: 'bg-[#FF4D00]',
    hoverText: 'text-[#050507]',
  },
  ghostLight: {
    base: 'border-black/[0.16] bg-transparent text-[#0A0A0D]',
    curtain: 'bg-[#0A0A0D]',
    hoverText: 'text-[#F5F4F0]',
  },
};

const SIZE_STYLES = {
  sm: 'min-h-[36px] px-4 py-1.5 text-xs',
  md: 'min-h-[44px] px-6 py-2.5 text-sm',
  lg: 'min-h-[54px] px-8 py-3.5 text-[15px]',
};

export const MagneticButton: React.FC<MagneticButtonProps> = (props) => {
  const {
    children,
    icon,
    trailingIcon,
    variant = 'ghostDark',
    size = 'md',
    className = '',
    active = false,
  } = props;

  const ref = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.4 });

  const handleMouseMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.2;
    rawX.set(Math.max(-9, Math.min(9, dx)));
    rawY.set(Math.max(-6, Math.min(6, dy)));
  };

  const handleMouseLeave = () => {
    setHovered(false);
    rawX.set(0);
    rawY.set(0);
  };

  const styleDef = VARIANT_STYLES[variant];
  const isFilled = hovered || active;

  const content = (
    <>
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={
          isFilled
            ? { y: '0%', scale: 1.35, borderRadius: '0%' }
            : { y: '108%', scale: 0.75, borderRadius: '50%' }
        }
        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        className={`pointer-events-none absolute inset-0 z-0 ${styleDef.curtain}`}
      />

      <span className="relative z-10 inline-flex items-center overflow-hidden">
        <motion.span
          initial={false}
          animate={{ y: isFilled ? '-115%' : '0%' }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex items-center gap-2 whitespace-nowrap font-medium"
        >
          {icon}
          <span>{children}</span>
          {trailingIcon}
        </motion.span>

        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{ y: isFilled ? '0%' : '115%' }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className={`absolute inset-0 inline-flex items-center gap-2 whitespace-nowrap font-semibold ${styleDef.hoverText}`}
        >
          {icon}
          <span>{children}</span>
          {trailingIcon}
        </motion.span>
      </span>
    </>
  );

  const sharedClasses = `relative inline-flex cursor-pointer select-none items-center justify-center overflow-hidden rounded-full border transition-colors duration-300 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${styleDef.base} ${SIZE_STYLES[size]} ${className}`;

  if ('href' in props && props.href) {
    const {
      children: _c,
      icon: _i,
      trailingIcon: _ti,
      variant: _v,
      size: _s,
      className: _cn,
      active: _a,
      ...anchorRest
    } = props;
    return (
      <motion.a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        style={{ x, y }}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={sharedClasses}
        {...(anchorRest as Record<string, unknown>)}
      >
        {content}
      </motion.a>
    );
  }

  const {
    children: _c,
    icon: _i,
    trailingIcon: _ti,
    variant: _v,
    size: _s,
    className: _cn,
    active: _a,
    type = 'button',
    ...buttonRest
  } = props as ButtonProps;

  return (
    <motion.button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type={type}
      style={{ x, y }}
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={sharedClasses}
      {...(buttonRest as Record<string, unknown>)}
    >
      {content}
    </motion.button>
  );
};
