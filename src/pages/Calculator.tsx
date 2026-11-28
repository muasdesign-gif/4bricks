import { useState } from 'react'
import { useSiteSettings } from '../hooks/useSiteSettings'
import { Calculator as CalcIcon, TrendingUp, DollarSign, Calendar, Percent, Building2, MapPin, Hammer } from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'

type TabType = 'loan' | 'construction' | 'stamp'

export default function Calculator() {
  const [activeTab, setActiveTab] = useState<TabType>('loan')

  const fmtPKR = (n: number) => {
    if (n >= 10_000_000) return `PKR ${(n/10_000_000).toFixed(2)} Crore`
    if (n >= 100_000)    return `PKR ${(n/100_000).toFixed(2)} Lakh`
    return `PKR ${Math.round(n).toLocaleString()}`
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header/>
      <div className="bg-gradient-to-r from-dark via-dark-100 to-dark pt-28 pb-14">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-gold-500/20 rounded-2xl mb-5">
            <CalcIcon size={28} className="text-gold-400"/>
          </div>
          <h1 className="font-heading text-4xl font-bold text-white mb-3">Property Calculators</h1>
          <p className="text-gray-400 text-lg">Calculate EMI, construction costs, and stamp duty</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6">
          <div className="flex gap-1">
            {[
              { id: 'loan', icon: DollarSign, label: 'Loan EMI' },
              { id: 'construction', icon: Hammer, label: 'Construction Cost' },
              { id: 'stamp', icon: Building2, label: 'Stamp Duty' },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as TabType)}
                className={`flex-1 flex items-center justify-center gap-2 py-4 px-4 font-medium text-sm border-b-2 transition-all ${
                  activeTab === t.id
                    ? 'border-gold-500 text-gold-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <t.icon size={18}/> {t.label} Calculator
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 md:px-10 py-10">
        {activeTab === 'loan' && <LoanCalculator fmtPKR={fmtPKR} />}
        {activeTab === 'construction' && <ConstructionCalculatorWrapper fmtPKR={fmtPKR} />}
        {activeTab === 'stamp' && <StampDutyCalculator fmtPKR={fmtPKR} />}
      </div>

      <Footer/>
    </div>
  )
}

function LoanCalculator({ fmtPKR }: { fmtPKR: (n: number) => string }) {
  const [propertyPrice, setPropertyPrice] = useState('')
  const [rate, setRate] = useState('12')
  const [term, setTerm] = useState('20')
  const [downPct, setDownPct] = useState('20')
  const [result, setResult] = useState<{ emi:number; total:number; interest:number; principal:number; down:number } | null>(null)

  const calculate = () => {
    const pp = parseFloat(propertyPrice)
    const down = (parseFloat(downPct)/100)*pp
    const principal = pp - down
    const mr = parseFloat(rate)/100/12
    const nm = parseFloat(term)*12
    if (mr === 0) {
      const emi = principal/nm
      setResult({ emi, total: emi*nm, interest: 0, principal, down })
      return
    }
    const emi = (principal * mr * Math.pow(1+mr,nm)) / (Math.pow(1+mr,nm)-1)
    setResult({ emi, total: emi*nm, interest: emi*nm-principal, principal, down })
  }

  const presets = [
    ['50 Lakh','5000000'],['1 Crore','10000000'],['1.5 Crore','15000000'],
    ['2 Crore','20000000'],['3 Crore','30000000'],['5 Crore','50000000'],
  ]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
      <div className="lg:col-span-3 bg-white rounded-2xl shadow-sm p-8">
        <h2 className="font-heading text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
          <DollarSign size={20} className="text-gold-500"/>Loan EMI Calculator
        </h2>

        <div className="mb-6">
          <label className="label-field mb-2">Quick Select Property Price</label>
          <div className="flex flex-wrap gap-2">
            {presets.map(([label, val])=>(
              <button key={val} onClick={()=>setPropertyPrice(val)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${propertyPrice===val?'bg-gold-500 text-white border-gold-500':'border-gray-200 text-gray-600 hover:border-gold-400'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label className="label-field">Property Price (PKR)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">PKR</span>
              <input type="number" value={propertyPrice} onChange={e=>setPropertyPrice(e.target.value)} className="input-field pl-14" placeholder="e.g. 10000000"/>
            </div>
            {propertyPrice && <p className="text-xs text-gold-600 mt-1">{fmtPKR(parseFloat(propertyPrice)||0)}</p>}
          </div>

          <div>
            <label className="label-field flex items-center justify-between">
              <span>Down Payment</span><span className="text-gold-500 font-semibold">{downPct}%</span>
            </label>
            <input type="range" min="0" max="50" value={downPct} onChange={e=>setDownPct(e.target.value)} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-gold-500"/>
            <div className="flex justify-between text-xs text-gray-400 mt-1"><span>0%</span><span>25%</span><span>50%</span></div>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <div>
              <label className="label-field flex items-center justify-between"><span>Annual Interest Rate</span><span className="text-gold-500 font-semibold">{rate}%</span></label>
              <div className="relative">
                <Percent size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"/>
                <input type="number" value={rate} onChange={e=>setRate(e.target.value)} step="0.1" min="0" max="30" className="input-field pl-9"/>
              </div>
              <p className="text-xs text-gray-400 mt-1">Bank rate: ~12-16%</p>
            </div>
            <div>
              <label className="label-field flex items-center justify-between"><span>Loan Term</span><span className="text-gold-500 font-semibold">{term} yrs</span></label>
              <div className="relative">
                <Calendar size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"/>
                <input type="number" value={term} onChange={e=>setTerm(e.target.value)} min="1" max="30" className="input-field pl-9"/>
              </div>
              <p className="text-xs text-gray-400 mt-1">Max: 30 years</p>
            </div>
          </div>

          <button onClick={calculate} disabled={!propertyPrice} className="btn-gold w-full py-4 text-lg flex items-center justify-center gap-2 disabled:opacity-50">
            <CalcIcon size={20}/>Calculate EMI
          </button>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-5">
        {result ? (
          <>
            <div className="bg-gradient-to-br from-gold-500 to-gold-600 rounded-2xl p-6 text-white text-center shadow-lg">
              <p className="text-white/80 text-sm mb-1">Monthly Payment (EMI)</p>
              <p className="font-heading text-4xl font-bold mb-1">{fmtPKR(result.emi)}</p>
              <p className="text-white/70 text-sm">per month</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-3">
              <h3 className="font-semibold text-gray-900 mb-4">Loan Breakdown</h3>
              {[
                { icon: DollarSign, label: 'Property Price',   val: fmtPKR(parseFloat(propertyPrice)) },
                { icon: TrendingUp, label: `Down Payment (${downPct}%)`, val: fmtPKR(result.down) },
                { icon: DollarSign, label: 'Loan Amount',       val: fmtPKR(result.principal) },
                { icon: TrendingUp, label: 'Total Interest',     val: fmtPKR(result.interest), red: true },
                { icon: DollarSign, label: 'Total Repayment',   val: fmtPKR(result.total), bold: true },
              ].map(r => (
                <div key={r.label} className="flex items-center justify-between py-1">
                  <div className="flex items-center gap-2 text-sm text-gray-600"><r.icon size={14} className="text-gold-500"/>{r.label}</div>
                  <span className={`text-sm font-semibold ${r.red?'text-red-500':r.bold?'text-gray-900':'text-gray-700'}`}>{r.val}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-400 text-center">* Estimates only. Consult your bank for exact figures.</p>
          </>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <CalcIcon size={48} className="text-gray-200 mx-auto mb-4"/>
            <p className="text-gray-500">Enter property details and click Calculate to see your monthly payment.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function ConstructionCalculatorWrapper({ fmtPKR }: { fmtPKR: (n: number) => string }) {
  const settings = useSiteSettings()
  const perSqftRates: Record<string, number> = {
    economy: settings.rate_economy,
    standard: settings.rate_standard,
    premium: settings.rate_premium,
    luxury: settings.rate_luxury,
  }
  return <ConstructionCalculator fmtPKR={fmtPKR} perSqftRates={perSqftRates} />
}

function ConstructionCalculator({ fmtPKR, perSqftRates }: { fmtPKR: (n: number) => string; perSqftRates: Record<string, number> }) {
  const [area, setArea] = useState('')
  const [areaUnit, setAreaUnit] = useState('marla')
  const [quality, setQuality] = useState('premium')
  const [result, setResult] = useState<{ total:number; perSqft:number; breakdown: {label:string; cost:number}[] } | null>(null)

  const calculate = () => {
    const areaVal = parseFloat(area)
    const sqft = areaUnit === 'marla' ? areaVal * 272.25 : areaUnit === 'kanal' ? areaVal * 5445 : areaUnit === 'sqyard' ? areaVal * 9 : areaVal
    const rate = perSqftRates[quality]
    const total = sqft * rate
    const breakdown = [
      { label: 'Foundation & Structure', cost: total * 0.30 },
      { label: 'Walls & Roofing', cost: total * 0.25 },
      { label: 'Flooring & Tiling', cost: total * 0.15 },
      { label: 'Electrical & Plumbing', cost: total * 0.12 },
      { label: 'Doors, Windows & Finishing', cost: total * 0.12 },
      { label: 'Painting & Extras', cost: total * 0.06 },
    ]
    setResult({ total, perSqft: rate, breakdown })
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
      <div className="lg:col-span-3 bg-white rounded-2xl shadow-sm p-8">
        <h2 className="font-heading text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
          <Hammer size={20} className="text-gold-500"/>Construction Cost Calculator
        </h2>

        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-field">Plot Area</label>
              <input type="number" value={area} onChange={e=>setArea(e.target.value)} className="input-field" placeholder="e.g. 10"/>
            </div>
            <div>
              <label className="label-field">Unit</label>
              <select value={areaUnit} onChange={e=>setAreaUnit(e.target.value)} className="input-field">
                <option value="marla">Marla</option>
                <option value="kanal">Kanal</option>
                <option value="sqft">Sq.ft</option>
                <option value="sqyard">Sq. Yard</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-field">Construction Quality</label>
            <div className="grid grid-cols-2 gap-3">
              {([['economy','Economy'],['standard','Standard'],['premium','Premium'],['luxury','Luxury']] as [string,string][]).map(([id, label]) => (
                <button key={id} onClick={()=>setQuality(id)}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${quality===id?'border-gold-500 bg-gold-50':'border-gray-200 hover:border-gold-300'}`}>
                  <p className="font-semibold text-gray-900">{label}</p>
                  <p className="text-xs text-gray-500">PKR {(perSqftRates[id] ?? 0).toLocaleString()}/sqft</p>
                </button>
              ))}
            </div>
          </div>

          <button onClick={calculate} disabled={!area} className="btn-gold w-full py-4 text-lg flex items-center justify-center gap-2 disabled:opacity-50">
            <Hammer size={20}/>Calculate Cost
          </button>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-5">
        {result ? (
          <>
            <div className="bg-gradient-to-br from-gold-500 to-gold-600 rounded-2xl p-6 text-white text-center shadow-lg">
              <p className="text-white/80 text-sm mb-1">Estimated Construction Cost</p>
              <p className="font-heading text-3xl font-bold mb-1">{fmtPKR(result.total)}</p>
              <p className="text-white/70 text-sm">@ PKR {result.perSqft.toLocaleString()} per sq.ft</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Cost Breakdown</h3>
              <div className="space-y-3">
                {result.breakdown.map(b => (
                  <div key={b.label} className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">{b.label}</span>
                    <span className="text-sm font-semibold text-gray-900">{fmtPKR(b.cost)}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-gray-400 text-center">* Estimates only. Actual costs vary based on materials, labor rates, and design complexity.</p>
          </>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <Hammer size={48} className="text-gray-200 mx-auto mb-4"/>
            <p className="text-gray-500">Enter plot area and quality level to estimate construction cost.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function StampDutyCalculator({ fmtPKR }: { fmtPKR: (n: number) => string }) {
  const [propertyValue, setPropertyValue] = useState('')
  const [city, setCity] = useState('punjab')
  const [propertyType, setPropertyType] = useState('residential')
  const [result, setResult] = useState<{ total:number; breakdown:{label:string; rate:number; amount:number}[] } | null>(null)

  const calculate = () => {
    const value = parseFloat(propertyValue)
    const isPunjab = city === 'punjab'
    const isCommercial = propertyType === 'commercial'

    const stampDutyRate = isPunjab ? 0.01 : 0.02
    const cvtRate = isCommercial ? 0.02 : 0.01
    const dcrRate = 0.01
    const miscCharges = Math.round(value * 0.005)

    const stampDuty = value * stampDutyRate
    const cvt = value * cvtRate
    const dcr = value * dcrRate

    const breakdown = [
      { label: 'Stamp Duty', rate: stampDutyRate * 100, amount: stampDuty },
      { label: 'Capital Value Tax (CVT)', rate: cvtRate * 100, amount: cvt },
      { label: 'District Council Rate', rate: 1, amount: dcr },
      { label: 'Misc. & Registration', rate: 0.5, amount: miscCharges },
    ]

    setResult({ total: stampDuty + cvt + dcr + miscCharges, breakdown })
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
      <div className="lg:col-span-3 bg-white rounded-2xl shadow-sm p-8">
        <h2 className="font-heading text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
          <Building2 size={20} className="text-gold-500"/>Stamp Duty Calculator
        </h2>

        <div className="space-y-5">
          <div>
            <label className="label-field">Property Value (PKR)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">PKR</span>
              <input type="number" value={propertyValue} onChange={e=>setPropertyValue(e.target.value)} className="input-field pl-14" placeholder="e.g. 10000000"/>
            </div>
            {propertyValue && <p className="text-xs text-gold-600 mt-1">{fmtPKR(parseFloat(propertyValue)||0)}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-field">Province / Region</label>
              <select value={city} onChange={e=>setCity(e.target.value)} className="input-field">
                <option value="punjab">Punjab</option>
                <option value="sindh">Sindh</option>
                <option value="kpk">KPK</option>
                <option value="islamabad">Islamabad</option>
              </select>
            </div>
            <div>
              <label className="label-field">Property Type</label>
              <select value={propertyType} onChange={e=>setPropertyType(e.target.value)} className="input-field">
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
              </select>
            </div>
          </div>

          <button onClick={calculate} disabled={!propertyValue} className="btn-gold w-full py-4 text-lg flex items-center justify-center gap-2 disabled:opacity-50">
            <Building2 size={20}/>Calculate Stamp Duty
          </button>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-5">
        {result ? (
          <>
            <div className="bg-gradient-to-br from-gold-500 to-gold-600 rounded-2xl p-6 text-white text-center shadow-lg">
              <p className="text-white/80 text-sm mb-1">Total Government Charges</p>
              <p className="font-heading text-3xl font-bold mb-1">{fmtPKR(result.total)}</p>
              <p className="text-white/70 text-sm">One-time transfer fees</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Fee Breakdown</h3>
              <div className="space-y-3">
                {result.breakdown.map(b => (
                  <div key={b.label} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">{b.label}</p>
                      <p className="text-xs text-gray-400">{b.rate}% of property value</p>
                    </div>
                    <span className="text-sm font-semibold text-gray-900">{fmtPKR(b.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-gray-400 text-center">* Estimates only. Actual fees may vary. Consult a legal expert for exact amounts.</p>
          </>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <Building2 size={48} className="text-gray-200 mx-auto mb-4"/>
            <p className="text-gray-500">Enter property value to calculate stamp duty and government charges.</p>
          </div>
        )}
      </div>
    </div>
  )
}
