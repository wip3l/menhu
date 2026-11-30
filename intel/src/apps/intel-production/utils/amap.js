// 高德地图 JS API 2.0 加载器:带安全码注入、Promise 缓存与失败重试
const AMAP_KEY = '3afe588854b762ae3a0cb39bb9137b26'
const SECURITY_JS_CODE = '12a4d375733b8548a7c7b78c7d03751e'

export function loadAMap() {
  window._AMapSecurityConfig = { securityJsCode: SECURITY_JS_CODE }
  if (window.AMap) return Promise.resolve(window.AMap)
  if (!loadAMap.promise) {
    loadAMap.promise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${AMAP_KEY}`
      script.onload = () => resolve(window.AMap)
      script.onerror = () => {
        loadAMap.promise = null
        reject(new Error('AMap script failed'))
      }
      document.head.appendChild(script)
    })
  }
  return loadAMap.promise
}
