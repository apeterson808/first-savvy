/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))',
  				'6': 'hsl(var(--chart-6))',
  				'7': 'hsl(var(--chart-7))',
  				'8': 'hsl(var(--chart-8))',
  				'9': 'hsl(var(--chart-9))',
  				'10': 'hsl(var(--chart-10))',
  				'11': 'hsl(var(--chart-11))',
  				'12': 'hsl(var(--chart-12))',
  				'13': 'hsl(var(--chart-13))',
  				'14': 'hsl(var(--chart-14))',
  				'15': 'hsl(var(--chart-15))',
  				'16': 'hsl(var(--chart-16))',
  				'17': 'hsl(var(--chart-17))',
  				'18': 'hsl(var(--chart-18))',
  				'19': 'hsl(var(--chart-19))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			},
  			'soft-green': 'hsl(var(--soft-green))',
  			'forest-green': 'hsl(var(--forest-green))',
  			'olive': 'hsl(var(--olive))',
  			'brown': 'hsl(var(--brown))',
  			'peach': 'hsl(var(--peach))',
  			'pink': 'hsl(var(--pink))',
  			'burgundy': 'hsl(var(--burgundy))',
  			'yellow': 'hsl(var(--yellow))',
  			'orange': 'hsl(var(--orange))',
  			'sky-blue': 'hsl(var(--sky-blue))',
  			'light-blue': 'hsl(var(--light-blue))',
  			'lavender': 'hsl(var(--lavender))',
  			'soft-teal': 'hsl(var(--soft-teal))',
  			'terracotta': 'hsl(var(--terracotta))',
  			'plum': 'hsl(var(--plum))',
  			'sage': 'hsl(var(--sage))',
  			'dusty-rose': 'hsl(var(--dusty-rose))',
  			'slate': 'hsl(var(--slate))',
  			'muted-gold': 'hsl(var(--muted-gold))'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			},
  			'caret-blink': {
  				'0%,70%,100%': { opacity: '1' },
  				'20%,50%': { opacity: '0' }
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			'caret-blink': 'caret-blink 1.25s ease-out infinite'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
