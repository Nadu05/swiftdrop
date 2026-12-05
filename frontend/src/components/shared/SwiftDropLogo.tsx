import React from 'react';

interface SwiftDropLogoProps {
  size?: number;
  borderRadius?: number | string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function SwiftDropLogo({
  size = 36,
  borderRadius = 8,
  alt = 'SwiftDrop logo',
  className,
  style,
}: SwiftDropLogoProps) {
  return (
    <img
      src="/swiftdrop_logo.jpeg"
      alt={alt}
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius,
        objectFit: 'cover',
        objectPosition: '100% 50%',
        display: 'block',
        flexShrink: 0,
        ...style,
      }}
    />
  );
}
