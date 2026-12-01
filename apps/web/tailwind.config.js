/** @type {import('tailwindcss').Config} */
module.exports = {
 // Gaya hover: hanya dipakai di perangkat yang memang bisa hover (mouse).
 // Di HP, tap memicu :hover palsu yang menempel sampai layar disentuh di
 // tempat lain (tombol tetap "tersorot" setelah ditekan).
 future: { hoverOnlyWhenSupported: true },
 darkMode: ['class'],
 content: [
   './pages/**/*.{js,jsx}',
   './components/**/*.{js,jsx}',
   './app/**/*.{js,jsx}',
   './src/**/*.{js,jsx}',
 ],
 theme: {
   container: {
     center: true,
     padding: '2rem',
     screens: {
       '2xl': '1400px',
     },
   },
   extend: {
     fontFamily: {
       sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
       display: ['Fraunces', 'Georgia', 'serif'],
       /* Web peminjaman punya identitas sendiri, bukan meminjam serif PCV.
          Plus Jakarta Sans: huruf buatan Indonesia, lugas dan padat - cocok
          untuk etalase sewa yang harus cepat dipindai. */
       sewa: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
     },
     colors: {
       /* ===== PCV Brand Palette: Alba (warm ivory) + Maroon #8E0100 ===== */
       alba: {
         50: '#FDFBF7',
         100: '#F8F4EC',
         200: '#EFE7D9',
         300: '#E2D6C2',
         400: '#CBB999',
       },
       maroon: {
         50: '#FBF1F0',
         100: '#F4DEDC',
         200: '#E6B8B4',
         300: '#D28A84',
         400: '#B54038',
         500: '#A11C13',
         600: '#8E0100',
         700: '#740100',
         800: '#5A0100',
         900: '#420000',
       },
       gold: {
         100: '#F7EFD8',
         200: '#EBDCA8',
         400: '#C9A227',
         600: '#9A7B1C',
       },
       /* ===== Web peminjaman =====
          SAMA PERSIS dengan merah PCV (maroon-600 / maroon-700) - web
          peminjaman memakai templat merah-putih PCV, tidak boleh warna lain.
          Ditulis sebagai triplet RGB di variabel CSS supaya gaya inline
          (rgb(var(--sewa-rgb))) dan modifier transparansi (bg-sewa/10) sama-sama
          jalan. Nilainya dipasang tetap oleh RentalLayout, bukan dari pengaturan. */
       sewa: {
         DEFAULT: 'rgb(var(--sewa-rgb, 142 1 0) / <alpha-value>)',
         tua: 'rgb(var(--sewa-tua-rgb, 116 1 0) / <alpha-value>)',
       },
       /* ===== shadcn tokens ===== */
       border: 'hsl(var(--border))',
       input: 'hsl(var(--input))',
       ring: 'hsl(var(--ring))',
       background: 'hsl(var(--background))',
       foreground: 'hsl(var(--foreground))',
       primary: {
         DEFAULT: 'hsl(var(--primary))',
         foreground: 'hsl(var(--primary-foreground))',
       },
       secondary: {
         DEFAULT: 'hsl(var(--secondary))',
         foreground: 'hsl(var(--secondary-foreground))',
       },
       destructive: {
         DEFAULT: 'hsl(var(--destructive))',
         foreground: 'hsl(var(--destructive-foreground))',
       },
       muted: {
         DEFAULT: 'hsl(var(--muted))',
         foreground: 'hsl(var(--muted-foreground))',
       },
       accent: {
         DEFAULT: 'hsl(var(--accent))',
         foreground: 'hsl(var(--accent-foreground))',
       },
       popover: {
         DEFAULT: 'hsl(var(--popover))',
         foreground: 'hsl(var(--popover-foreground))',
       },
       card: {
         DEFAULT: 'hsl(var(--card))',
         foreground: 'hsl(var(--card-foreground))',
       },
       sidebar: {
         DEFAULT: 'hsl(var(--sidebar-background))',
         foreground: 'hsl(var(--sidebar-foreground))',
         primary: 'hsl(var(--sidebar-primary))',
         'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
         accent: 'hsl(var(--sidebar-accent))',
         'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
         border: 'hsl(var(--sidebar-border))',
         ring: 'hsl(var(--sidebar-ring))',
       },
     },
     borderRadius: {
       lg: 'var(--radius)',
       md: 'calc(var(--radius) - 2px)',
       sm: 'calc(var(--radius) - 4px)',
     },
     boxShadow: {
       card: '0 1px 2px rgba(66, 32, 6, 0.04), 0 4px 16px rgba(66, 32, 6, 0.06)',
       'card-hover': '0 2px 4px rgba(66, 32, 6, 0.06), 0 12px 32px rgba(66, 32, 6, 0.12)',
       /* Bayangan netral untuk web peminjaman - bayangan PCV bernada cokelat
          hangat, yang terlihat kotor di atas latar putih.
          SENGAJA tidak dinamai `sewa`: `sewa` juga nama warna, dan Tailwind
          lalu membaca `shadow-sewa` sekaligus sebagai WARNA bayangan - hasilnya
          pendaran hijau di sekeliling setiap kartu. */
       lembut: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.06)',
       angkat: '0 2px 6px rgba(15, 23, 42, 0.06), 0 18px 48px rgba(15, 23, 42, 0.12)',
       /* Bayangan berlapis ala Apple: satu garis tipis dekat + satu bayangan
          jauh yang sangat lembut. Hasilnya kartu terasa "melayang", bukan
          ditempel dengan bayangan tebal. */
       float: '0 1px 1px rgba(66, 32, 6, 0.04), 0 6px 12px -4px rgba(66, 32, 6, 0.08), 0 24px 48px -12px rgba(66, 32, 6, 0.18)',
       /* Untuk pop-up (dialog, menu): lebih jauh dan lebih dalam supaya jelas
          berada DI ATAS halaman. */
       pop: '0 0 0 1px rgba(66, 32, 6, 0.06), 0 12px 24px -6px rgba(66, 32, 6, 0.16), 0 40px 80px -16px rgba(66, 32, 6, 0.32)',
     },
     transitionTimingFunction: {
       /* Kurva "keluar" ala iOS: cepat di awal, mendarat sangat pelan. */
       apple: 'cubic-bezier(0.22, 1, 0.36, 1)',
       /* Kurva lembar (sheet) iOS. */
       sheet: 'cubic-bezier(0.32, 0.72, 0, 1)',
       /* Pegas sedikit memantul - didefinisikan di index.css (--ease-pegas). */
       pegas: 'var(--ease-pegas)',
     },
     keyframes: {
       'accordion-down': {
         from: {
           height: '0',
         },
         to: {
           height: 'var(--radix-accordion-content-height)',
         },
       },
       'accordion-up': {
         from: {
           height: 'var(--radix-accordion-content-height)',
         },
         to: {
           height: '0',
         },
       },
       'fade-in': {
         from: { opacity: '0', transform: 'translateY(8px) scale(0.985)' },
         to: { opacity: '1', transform: 'translateY(0) scale(1)' },
       },
       /* Pop-up muncul: membesar dari 92% dengan sedikit pantulan. */
       pop: {
         from: { opacity: '0', transform: 'scale(0.92) translateY(8px)' },
         to: { opacity: '1', transform: 'scale(1) translateY(0)' },
       },
       /* Latar gelap di belakang pop-up. */
       latar: {
         from: { opacity: '0', backdropFilter: 'blur(0px)' },
         to: { opacity: '1' },
       },
       /* Lembar naik dari bawah (HP). */
       naik: {
         from: { opacity: '0', transform: 'translateY(24px)' },
         to: { opacity: '1', transform: 'translateY(0)' },
       },
       /* Pilihan jawaban benar: "berdetak" sekali. */
       benar: {
         '0%': { transform: 'scale(1)' },
         '35%': { transform: 'scale(1.025)' },
         '100%': { transform: 'scale(1)' },
       },
       /* Pilihan jawaban salah: geleng kecil, seperti kolom sandi salah di iOS. */
       goyang: {
         '0%, 100%': { transform: 'translateX(0)' },
         '20%': { transform: 'translateX(-6px)' },
         '40%': { transform: 'translateX(5px)' },
         '60%': { transform: 'translateX(-3px)' },
         '80%': { transform: 'translateX(2px)' },
       },
       /* Pergantian halaman: cuma opasitas, sengaja TANPA transform - transform
          di pembungkus halaman membuat header sticky dan bilah bawah fixed
          ikut bergeser selama animasi berjalan. */
       halaman: {
         from: { opacity: '0' },
         to: { opacity: '1' },
       },
       /* Objek 3D melayang naik-turun pelan, seperti diletakkan di udara. */
       ambang: {
         '0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
         '50%': { transform: 'translateY(-10px) rotate(-1.5deg)' },
       },
       /* Cahaya ambien di hero: bergeser sangat pelan. */
       melayang: {
         '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)' },
         '50%': { transform: 'translate3d(3%, -4%, 0) scale(1.08)' },
       },
     },
     animation: {
       'accordion-down': 'accordion-down 0.2s ease-out',
       'accordion-up': 'accordion-up 0.2s ease-out',
       'fade-in': 'fade-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
       pop: 'pop 0.42s var(--ease-pegas) both',
       latar: 'latar 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
       naik: 'naik 0.5s cubic-bezier(0.32, 0.72, 0, 1) both',
       benar: 'benar 0.5s var(--ease-pegas)',
       goyang: 'goyang 0.45s cubic-bezier(0.36, 0.07, 0.19, 0.97)',
       halaman: 'halaman 0.24s ease-out backwards',
       melayang: 'melayang 18s ease-in-out infinite',
       ambang: 'ambang 7s ease-in-out infinite',
     },
   },
 },
 plugins: [require('tailwindcss-animate')],
};
