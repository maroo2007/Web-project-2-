import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

/**
 * Section titles rise out of a mask as they scroll in (the gem.eg "revealText").
 * Content is visible by default if scripts or observers fail.
 */
export function RevealTitle({ children, as = 'h2', className }: { children: ReactNode; as?: 'h1' | 'h2'; className?: string }) {
  const reduce = useReducedMotion();
  const Tag = as === 'h1' ? motion.h1 : motion.h2;
  return (
    <div className={`section-title reveal-title ${className ?? ''}`}>
      <span className="reveal-mask">
        <Tag
          initial={reduce ? false : { y: '105%' }}
          whileInView={{ y: '0%' }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        >
          {children}
        </Tag>
      </span>
    </div>
  );
}

/** Soft lift for a block of content; used sparingly, once per section. */
export function Rise({
  children,
  delay = 0,
  className,
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  /** 'li' when the block is an item of a list, so the list markup stays valid */
  as?: 'div' | 'li';
}) {
  const reduce = useReducedMotion();
  const Tag = as === 'li' ? motion.li : motion.div;
  return (
    <Tag
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Tag>
  );
}
