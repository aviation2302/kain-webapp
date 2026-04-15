import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/', // 🔥 [핵심 추가] 어떤 깊은 주소로 들어와도 무조건 최상단에서 파일을 찾도록 강제 고정!
  plugins: [
    react(),
    tailwindcss(),
  ],
})