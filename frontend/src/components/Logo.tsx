import React from 'react';

interface LogoProps {
  className?: string;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const Logo: React.FC<LogoProps> = ({ className = '', showText = true, size = 'md' }) => {
  const sizes = {
    sm: { logo: 'h-8 w-auto', text: 'text-lg' },
    md: { logo: 'h-10 w-auto', text: 'text-xl' },
    lg: { logo: 'h-12 w-auto', text: 'text-2xl' },
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* NIC Logo Image */}
      <img
        src="/assets/nic-logo.png"
        alt="National Insurance Commission"
        className={sizes[size].logo}
        onError={(e) => {
          // Fallback if image doesn't load
          e.currentTarget.src = 'https://via.placeholder.com/40x40?text=NIC';
        }}
      />
      
      {showText && (
        <div className="flex flex-col">
          <span className={`font-bold text-purple-800 ${sizes[size].text}`}>
            National Insurance Commission
          </span>
          <span className="text-xs text-gray-500">Application Portal</span>
        </div>
      )}
    </div>
  );
};

export default Logo;