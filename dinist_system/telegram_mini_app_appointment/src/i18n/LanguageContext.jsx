import { useEffect, useMemo, useState } from 'react'
import { LanguageContext } from './language-context'

const km={
  'Central Clinic':'គ្លីនិកកណ្ដាល','Patient ID':'លេខសម្គាល់អ្នកជំងឺ','Home':'ទំព័រដើម','Bookings':'ការកក់','Appointments':'ការណាត់ជួប','Billing':'វិក្កយបត្រ','Profile':'ប្រវត្តិរូប',
  'Confirmed':'បានបញ្ជាក់','Pending':'រង់ចាំ','Cancelled':'បានលុបចោល','All':'ទាំងអស់','In 3 Days':'នៅ ៣ ថ្ងៃទៀត','Dental Cleaning':'សម្អាតធ្មេញ','View Details':'មើលលម្អិត','Reschedule':'ប្ដូរកាលវិភាគ',
  'Quick Services':'សេវារហ័ស','Book Visit':'កក់ការពិនិត្យ','Care Plan':'ផែនការព្យាបាល','Payments':'ការទូទាត់','Earliest Oct 16':'ឆាប់បំផុត ១៦ តុលា','Step 2 of 3':'ជំហាន ២ នៃ ៣','$50.00 Due':'ត្រូវបង់ $50.00',
  'In Progress':'កំពុងដំណើរការ','Session 3 Upcoming':'វគ្គទី ៣ ខាងមុខ','Root Canal Treatment':'ការព្យាបាលឫសធ្មេញ','View':'មើល','sessions completed':'វគ្គបានបញ្ចប់','Next Session:':'វគ្គបន្ទាប់៖',
  'Billing Overview':'សង្ខេបវិក្កយបត្រ','Remaining:':'នៅសល់៖','Latest invoice':'វិក្កយបត្រចុងក្រោយ',
  'Patient Login':'ចូលគណនីអ្នកជំងឺ','Welcome':'សូមស្វាគមន៍','Secure access to your dental care':'ចូលប្រើសេវាថែទាំធ្មេញដោយសុវត្ថិភាព','Enter your 6-digit code':'បញ្ចូលលេខកូដ ៦ ខ្ទង់','Use the access code provided by your clinic admin.':'ប្រើលេខកូដដែលផ្ដល់ដោយអ្នកគ្រប់គ្រងគ្លីនិក។','Continue':'បន្ត','Need help? Contact DentalCare Central':'ត្រូវការជំនួយ? ទាក់ទង DentalCare Central',
  'My Bookings':'ការកក់របស់ខ្ញុំ','Your upcoming visits':'ការពិនិត្យខាងមុខ','Book New Visit':'កក់ការពិនិត្យថ្មី','Upcoming':'ខាងមុខ','Visit History':'ប្រវត្តិការពិនិត្យ',
  'Track all your appointment requests':'តាមដានសំណើការណាត់ជួបទាំងអស់','View appointment':'មើលការណាត់ជួប',
  'Payments and invoices':'ការទូទាត់ និងវិក្កយបត្រ','Outstanding balance':'សមតុល្យមិនទាន់បង់','Total plan':'តម្លៃសរុប','Paid':'បានបង់','Payment History':'ប្រវត្តិការទូទាត់','Download All Receipts':'ទាញយកបង្កាន់ដៃទាំងអស់',
  'Personal Information':'ព័ត៌មានផ្ទាល់ខ្លួន','Contact & Address':'ទំនាក់ទំនង និងអាសយដ្ឋាន','Notifications':'ការជូនដំណឹង','Privacy & Security':'ឯកជនភាព និងសុវត្ថិភាព','Active Patient':'អ្នកជំងឺសកម្ម','Your clinic':'គ្លីនិករបស់អ្នក','Sign Out':'ចាកចេញ',
  'Appointment Details':'ព័ត៌មានលម្អិតការណាត់ជួប','Before your visit':'មុនពេលមកពិនិត្យ','Cancel Visit':'លុបចោលការពិនិត្យ',
  'Your schedule':'កាលវិភាគរបស់អ្នក','Appointment Calendar':'ប្រតិទិនការណាត់ជួប','No appointment':'គ្មានការណាត់ជួប','Done':'រួចរាល់',
  'New appointment':'ការណាត់ជួបថ្មី','Appointment update':'បច្ចុប្បន្នភាពការណាត់ជួប','Action required':'ត្រូវការសកម្មភាព','Notification':'ការជូនដំណឹង','Pending confirmation':'រង់ចាំការបញ្ជាក់','Confirm':'បញ្ជាក់','Cancel Appointment':'លុបចោលការណាត់ជួប','Why are you cancelling?':'ហេតុអ្វីបានជាអ្នកលុបចោល?','Go Back':'ត្រឡប់ក្រោយ','Submit Cancellation':'បញ្ជូនការលុបចោល',
  'Sign out?':'ចាកចេញ?','Cancel':'បោះបង់','Download All Invoices':'ទាញយកវិក្កយបត្រទាំងអស់','Save Digital Receipt':'រក្សាទុកបង្កាន់ដៃឌីជីថល','Payment received':'បានទទួលការទូទាត់','Total paid':'សរុបបានបង់',
}

export function LanguageProvider({children}){
  const [language,setLanguage]=useState('km')
  useEffect(()=>{document.documentElement.lang=language;document.documentElement.dataset.language=language},[language])
  const value=useMemo(()=>({language,t:(text)=>language==='km'?(km[text]||text):text,toggleLanguage:()=>setLanguage(current=>current==='km'?'en':'km')}),[language])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
