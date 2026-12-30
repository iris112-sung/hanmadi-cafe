import { translate } from "../../i18n/translate.js"

import seed from './catalog.json' with {type:'json'}

export const MENUS = [...seed]
export let revision = 'initial'
export function applyCatalog(data) {
    MENUS.splice(0, MENUS.length, ...data.menus)
    revision = data.revision
}

export const CATEGORIES = [
    { id: "all", label: "전체 메뉴", icon: "grid" },
    { id: "coffee", label: "커피", icon: "coffee" },
    { id: "noncoffee", label: "논커피", icon: "leaf" },
    { id: "frappe", label: "프라페", icon: "frappe" },
    { id: "bakery", label: "베이커리", icon: "cake" },
]

/** 메뉴 이름·설명의 영어/일본어 번역 (한국어는 MENUS 원문 사용) */
const MENU_I18N = {
    1: {
        en: { name: "Americano", description: "Deep, rich espresso with a clean finish." },
        ja: { name: "アメリカーノ", description: "深く濃いエスプレッソ、すっきりとした余韻。" },
    },
    2: {
        en: { name: "Vanilla Cream Latte", description: "Smooth vanilla cream meets espresso in a sweet blend." },
        ja: { name: "バニラクリームラテ", description: "なめらかなバニラクリームとエスプレッソの甘い出会い。" },
    },
    3: {
        en: { name: "Caffè Latte", description: "Rich espresso with smooth, nutty milk." },
        ja: { name: "カフェラテ", description: "香ばしいミルクに豊かなエスプレッソを合わせました。" },
    },
    4: {
        en: { name: "Jeju Matcha Latte", description: "Bold Jeju matcha with mellow, creamy milk." },
        ja: { name: "済州抹茶ラテ", description: "済州抹茶の濃い風味とミルクのまろやかさ。" },
    },
    5: {
        en: { name: "Real Strawberry Milk", description: "Packed with real strawberry pieces in every sip." },
        ja: { name: "リアルいちごミルク", description: "ひと口ごとにぷちぷち、本物のいちご果肉がたっぷり。" },
    },
    6: {
        en: { name: "Deep Chocolate Frappé", description: "Rich chocolate and sweet cream, served ice-cold." },
        ja: { name: "ディープチョコフラッペ", description: "濃厚なチョコレートと甘いクリームを冷たく楽しめます。" },
    },
    7: {
        en: { name: "Strawberry Cake", description: "Fluffy sponge layered with fresh cream and tangy strawberries." },
        ja: { name: "生いちごケーキ", description: "ふわふわのスポンジに生クリームと甘酸っぱいいちご。" },
    },
    8: {
        en: { name: "Butter Croissant", description: "Flaky layers with a rich buttery aroma." },
        ja: { name: "バタークロワッサン", description: "幾重にもサクサク、豊かに広がるバターの香り。" },
    },
    9: {
        en: { name: "Basque Cheesecake", description: "A deeply caramelized top over soft, rich cheese." },
        ja: { name: "バスクチーズケーキ", description: "しっかり焼き上げた表面の中に、なめらかで濃厚なチーズ。" },
    },
}

const ALLERGEN_I18N = {
    없음: { en: "None", ja: "なし" },
    우유: { en: "Milk", ja: "乳" },
    대두: { en: "Soy", ja: "大豆" },
    밀: { en: "Wheat", ja: "小麦" },
    달걀: { en: "Egg", ja: "卵" },
}

export const findMenu = (id) => MENUS.find((m) => m.id === id)

/** 메뉴의 이름·설명·알레르기 성분을 선택한 언어로 돌려줍니다. */
export function localizeMenu(menu, lang = "ko") {
    if (!menu) return { name: "", description: "", allergens: "" }
    if (lang === "ko") {
        return { name: menu.name, description: menu.description, allergens: menu.allergens }
    }
    const text = menu.custom ? {} : MENU_I18N[menu.id]?.[lang] || {}
    return {
        name: text.name ?? menu.name,
        description: text.description ?? menu.description,
        allergens: menu.allergens
            ?.split(/,\s*/)
            .map((a) => ALLERGEN_I18N[a]?.[lang] ?? a)
            .join(", "),
    }
}

/** 금액 표기: 한국어 "3,000원", 영어·일본어 "₩3,000" */
export const money = (n, lang = "ko") => {
    if (typeof n !== "number") return n
    return lang === "ko"
        ? `${n.toLocaleString("ko-KR")}원`
        : `₩${n.toLocaleString("en-US")}`
}

export function defaults(menu) {
    return {
        temperature: menu.temps?.[0] || "",
        size: "Regular",
        shots: 0,
        quantity: 1,
    }
}

export function unitPrice(menu, options = {}) {
    const sizeExtra =
        options.size === "Large" && menu.largeExtra != null ? menu.largeExtra : 0
    const shotsExtra =
        menu.shotExtra != null && options.shots ? options.shots * menu.shotExtra : 0
    return menu.price + sizeExtra + shotsExtra
}

export function lineKey(id, o = {}) {
    return `${id}:${o.temperature || ""}:${o.size || "Regular"}:${o.shots || 0}`
}

export function total(cart = []) {
    return cart.reduce((sum, line) => {
        const menu = MENUS.find((m) => m.id === line.id)
        return sum + (menu ? unitPrice(menu, line) * line.quantity : 0)
    }, 0)
}

export function optionsText(line, lang = "ko") {
    const m = MENUS.find((m) => m.id === line.id)
    if (!m) return ""
    return m.category === "bakery"
        ? translate(lang, "option.bakery")
        : [
              line.temperature,
              line.size,
              line.shots ? translate(lang, "option.shot", { n: line.shots }) : null,
          ]
              .filter(Boolean)
              .join(" · ")
}

const counts = {
    한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9,
    열: 10, 스물: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90
}
const ones = Object.entries(counts).filter(([, value]) => value < 10)
for (const [prefix, value] of Object.entries(counts).filter(([, value]) => value >= 10)) {
    for (const [suffix, unit] of ones) counts[prefix + suffix] = value + unit
}
counts.스무 = 20
export const countPattern = `(?:\\d+|${Object.keys(counts).sort((a, b) => b.length - a.length).join("|")})`
export const readCount = (value) => counts[value] ?? Number(value)

/**
 * parseOrder
 * 음성 인식 또는 텍스트 입력된 한국어 자연어 문장에서 메뉴, 수량, 옵션을 분석합니다.
 * @param {string} text 사용자 음성 텍스트
 * @returns {{ menu?: object, options?: object, error?: string }}
 */
export function parseOrder(text,selected) {
    const compact = text.replace(/\s/g, "").toLowerCase()
    const found = selected ? [selected] : MENUS.filter((m) =>
        m.aliases.some((a) => compact.includes(a.replace(/\s/g, "")))
    )
    if (found.length !== 1) {
        return {
            error: found.length
                ? "한 번에 메뉴 하나씩 말씀해 주세요."
                : "메뉴를 찾지 못했어요. 메뉴 이름을 다시 말씀해 주세요.",
        }
    }
    const menu = found[0]
    const options = defaults(menu)

    const shot = compact.match(
        new RegExp(`(?:샷(?:을)?(${countPattern})?(?:개)?|(${countPattern})샷)(?:을)?추가`)
    )
    if (shot) {
        if (menu.shotExtra == null) {
            return { error: "이 메뉴는 샷 추가가 안 돼요." }
        }
        options.shots = shot[1] || shot[2] ? readCount(shot[1] || shot[2]) : 1
        if (options.shots < 1 || options.shots > 2) {
            return { error: "샷은 1개 또는 2개 추가할 수 있어요." }
        }
    } else if (/샷.*추가/.test(compact)) {
        return { error: "추가할 샷 수를 1개 또는 2개로 말씀해 주세요." }
    }

    const quantityText = shot ? compact.replace(shot[0], "") : compact
    if (/-\d+(?:잔|개|조각|병|컵|인분)|\d+\.\d+(?:잔|개|조각|병|컵|인분)/.test(quantityText)) {
        return { error: "수량은 1개부터 99개까지 정수로 말씀해 주세요." }
    }
    const quantities = [...quantityText.matchAll(new RegExp(`(${countPattern})(?:잔|개|조각|병|컵|인분)`, "g"))]
    if (quantities.length > 1) {
        return { error: "한 번에 메뉴 하나씩 말씀해 주세요." }
    }
    if (quantities.length) {
        options.quantity = readCount(quantities[0][1])
    }
    if (options.quantity < 1 || options.quantity > 99) {
        return { error: "수량은 1개부터 99개까지 주문할 수 있어요." }
    }

    if (/따뜻|뜨거|핫|hot/.test(compact) && /아이스|차갑|ice|아아/.test(compact)) {
        return { error: "온도는 시원하게 또는 따뜻하게 중 하나만 말씀해 주세요." }
    }
    if (/따뜻|뜨거|핫|hot/.test(compact)) {
        if (!menu.temps.includes("HOT")) {
            return { error: `${menu.name}는 따뜻한 옵션이 없어요. 다른 옵션을 선택해 주세요.` }
        }
        options.temperature = "HOT"
    }
    if (/라지|크게|large/.test(compact) && menu.largeExtra != null) {
        options.size = "Large"
    }

    return { menu, options }
}

