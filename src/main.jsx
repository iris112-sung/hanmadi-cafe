import { applyCatalog } from './components/menu/menuData'
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.jsx"
import "./hanmadi.css"

try {
    const saved=JSON.parse(localStorage.getItem('cafe-menu'))
    if(saved?.menus?.length)applyCatalog(saved)
} catch { /* 저장소를 사용할 수 없는 환경에서도 기본 메뉴를 표시합니다. */ }

createRoot(document.getElementById("root")).render(<App />)
