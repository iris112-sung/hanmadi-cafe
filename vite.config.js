import process from 'node:process'
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
    plugins:[react()],
    server:{proxy:{'/api/voice':{
        target:'http://127.0.0.1:'+(process.env.CAFE_BRIDGE_PORT||29871),changeOrigin:true,
        rewrite:raw=>'/kiosk/'+new URL(raw,'http://localhost').searchParams.get('op')
    }}}
})
