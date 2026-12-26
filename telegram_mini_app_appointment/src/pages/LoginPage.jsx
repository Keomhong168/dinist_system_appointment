import { useRef, useState } from 'react'
import Icon from '../components/common/Icon'
import useLanguage from '../i18n/useLanguage'

const DEMO_CODE = '123456'
const CODE_LENGTH = 6

export default function LoginPage({ onLogin }) {
  const {language,t,toggleLanguage}=useLanguage()
  const [digits,setDigits]=useState(Array(CODE_LENGTH).fill(''))
  const [error,setError]=useState('')
  const inputs=useRef([])

  const verifyCompleteCode=(next)=>{
    const code=next.join('')
    if(code.length!==CODE_LENGTH) return
    if(code===DEMO_CODE){setError('');onLogin();return}
    setError('The code is incorrect. Please check and try again.')
    setDigits(Array(CODE_LENGTH).fill(''))
    requestAnimationFrame(()=>inputs.current[0]?.focus())
  }

  const updateDigit=(index,value)=>{
    const digit=value.replace(/\D/g,'').slice(-1)
    const next=[...digits]
    next[index]=digit
    setDigits(next)
    setError('')
    if(digit&&index<CODE_LENGTH-1) inputs.current[index+1]?.focus()
    verifyCompleteCode(next)
  }

  const handleKeyDown=(index,event)=>{
    if(event.key==='Backspace'&&!digits[index]&&index>0) inputs.current[index-1]?.focus()
    if(event.key==='ArrowLeft'&&index>0) inputs.current[index-1]?.focus()
    if(event.key==='ArrowRight'&&index<CODE_LENGTH-1) inputs.current[index+1]?.focus()
  }

  const handlePaste=(event)=>{
    const pasted=event.clipboardData.getData('text').replace(/\D/g,'').slice(0,CODE_LENGTH)
    if(!pasted) return
    event.preventDefault()
    const next=Array(CODE_LENGTH).fill('')
    pasted.split('').forEach((digit,index)=>{next[index]=digit})
    setDigits(next)
    setError('')
    inputs.current[Math.min(pasted.length,CODE_LENGTH)-1]?.focus()
    verifyCompleteCode(next)
  }

  const submit=(event)=>{
    event.preventDefault()
    if(digits.join('')!==DEMO_CODE){setError('The code is incorrect. Please check and try again.');inputs.current[0]?.focus();return}
    setError('')
    onLogin()
  }

  return <main className="login-page"><button className="login-language" type="button" onClick={toggleLanguage} aria-label={`Current language: ${language==='km'?'Khmer':'English'}. Switch language`} title={language==='km'?'Khmer':'English'}><span aria-hidden="true">{language==='km'?'🇰🇭':'🇺🇸'}</span></button><div className="login-brand"><div className="login-logo"><Icon name="tooth" size={38}/></div><span>DentalCare</span></div><section className="login-card"><div className="login-welcome"><span className="login-avatar"><Icon name="user" size={32}/></span><p>{t('Welcome')}</p><h1>{t('Patient Login')}</h1><small>{t('Secure access to your dental care')}</small></div><form onSubmit={submit}><div className="code-heading"><label htmlFor="code-digit-1">{t('Enter your 6-digit code')}</label><p>{t('Use the access code provided by your clinic admin.')}</p></div><div className={`code-inputs ${error?'has-error':''}`} onPaste={handlePaste}>{digits.map((digit,index)=><input key={index} ref={(element)=>{inputs.current[index]=element}} id={`code-digit-${index+1}`} type="password" inputMode="numeric" pattern="[0-9]*" maxLength="1" autoComplete={index===0?'one-time-code':'off'} aria-label={`Secret code digit ${index+1}`} value={digit} onChange={(event)=>updateDigit(index,event.target.value)} onKeyDown={(event)=>handleKeyDown(index,event)} autoFocus={index===0}/>)}</div>{error&&<p className="login-error" role="alert">{error}</p>}<button className="login-button" type="submit">{t('Continue')} <Icon name="arrow" size={20}/></button></form></section><p className="login-help">{t('Need help? Contact DentalCare Central')}</p></main>
}
