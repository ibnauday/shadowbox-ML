export const tk = (n: number) => '৳' + Math.round(n).toLocaleString('en-IN')
export const uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3)
export const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const addDays = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d
}
export const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
export const waLink = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
export const normalisePhone = (p: string) => {
  let d = p.replace(/\D/g, '')
  if (d.startsWith('01')) d = '88' + d
  return d
}
export const validPhone = (p: string) => /^8801[3-9]\d{8}$/.test(normalisePhone(p))
