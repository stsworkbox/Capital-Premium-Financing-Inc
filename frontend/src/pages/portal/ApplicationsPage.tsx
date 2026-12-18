import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  PlusCircleIcon, MagnifyingGlassIcon, FunnelIcon, ArrowRightIcon,
  CheckCircleIcon, ClockIcon, ExclamationCircleIcon, DocumentTextIcon,
  TrashIcon, PencilSquareIcon, ArrowPathIcon,
} from '@heroicons/react/24/outline'
import { useMyApplications } from '@/hooks/useMyApplications'
import { loanService } from '@/services/loanService'
import { useToast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { formatCurrency } from '@/lib/utils'
import type { ApplicationSummary } from '@/services/loanService'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

type AppStatus = string
const statusCfg: Record<string, { label:string; badge:string; icon:typeof ClockIcon }> = {
  draft:               { label:'Draft',          badge:'badge-gray',   icon:DocumentTextIcon },
  submitted:           { label:'Submitted',       badge:'badge-blue',   icon:ClockIcon },
  under_review:        { label:'Under Review',    badge:'badge-amber',  icon:ClockIcon },
  documents_requested: { label:'Docs Required',   badge:'badge-amber',  icon:ExclamationCircleIcon },
  approved:            { label:'Approved',        badge:'badge-green',  icon:CheckCircleIcon },
  funded:              { label:'Funded',          badge:'badge-green',  icon:CheckCircleIcon },
  declined:            { label:'Declined',        badge:'badge-red',    icon:ExclamationCircleIcon },
  withdrawn:           { label:'Withdrawn',       badge:'badge-gray',   icon:ExclamationCircleIcon },
}
const getCfg = (s:string) => statusCfg[s] ?? { label:s, badge:'badge-gray', icon:ClockIcon }
const accentColor = (s:string) => s==='funded'?'bg-emerald-500':s==='declined'?'bg-red-400':'bg-brand-950'

const PAGE_SIZE = 6
const ALL_STATUSES = ['draft','submitted','under_review','documents_requested','approved','funded','declined','withdrawn']

function ApplicationCard({ app, delay, onDelete }: { app:ApplicationSummary; delay:number; onDelete:(id:string,ref:string)=>void }) {
  const navigate = useNavigate()
  const isDraft = app.status === 'draft'
  const { badge, label, icon:Icon } = getCfg(app.status)
  return (
    <motion.div initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.3, delay }}
      className="bg-white rounded-2xl border border-gray-100 shadow-premium hover:shadow-premium-md hover:-translate-y-0.5 transition-all duration-300 overflow-hidden">
      <div className={`h-[2px] w-full ${accentColor(app.status)}`}/>
      <div className="p-5 md:p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] text-gray-400 font-semibold tracking-wider uppercase mb-0.5">{app.reference}</p>
            <h3 className="font-display font-bold text-gray-900 text-lg leading-tight">
              {app.loan_category ? app.loan_category.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())+' Loan' : 'Loan Application'}
            </h3>
          </div>
          <span className={`badge ${badge} flex items-center gap-1.5 flex-shrink-0`}>
            <Icon className="h-3 w-3"/>{label}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider mb-0.5">Amount</p>
            <p className="text-sm font-bold text-gray-900">{app.loan_amount?formatCurrency(parseFloat(app.loan_amount)):'—'}</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider mb-0.5">{app.submitted_at?'Submitted':'Last Updated'}</p>
            <p className="text-xs font-bold text-gray-900">
              {new Date(app.submitted_at??app.updated_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-3 border-t border-gray-50 flex-wrap">
          {isDraft && (
            <>
              <button onClick={()=>navigate('/portal/apply')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all duration-200 active:scale-[0.97] shadow-navy"
                style={{ background:'linear-gradient(135deg, #0f1f4d, #1e3a8a)' }}>
                <ArrowPathIcon className="h-3.5 w-3.5"/>Continue
              </button>
              <button onClick={()=>navigate('/portal/apply')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 text-gray-600 text-xs font-semibold hover:bg-gray-50 transition-colors">
                <PencilSquareIcon className="h-3.5 w-3.5"/>Edit
              </button>
              <button onClick={()=>onDelete(app.id,app.reference)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 transition-colors ml-auto">
                <TrashIcon className="h-3.5 w-3.5"/>Delete
              </button>
            </>
          )}
          {!isDraft && (
            <button onClick={()=>navigate('/portal/applications')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-950/70 hover:text-brand-950 transition-colors ml-auto group">
              View Details<ArrowRightIcon className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform"/>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export default function ApplicationsPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { data:applications, isLoading, isError, refetch } = useMyApplications()
  const [search,setSearch]=useState('')
  const [filterStatus,setFilterStatus]=useState<AppStatus|'all'>('all')
  const [page,setPage]=useState(1)
  const [deleting,setDeleting]=useState<string|null>(null)
  const [confirmDelete,setConfirmDelete]=useState<{id:string;ref:string}|null>(null)

  const filtered=(applications??[]).filter(a=>{
    const q=search.toLowerCase()
    return(!q||a.reference.toLowerCase().includes(q)||(a.loan_category??'').toLowerCase().includes(q))&&(filterStatus==='all'||a.status===filterStatus)
  })
  const totalPages=Math.ceil(filtered.length/PAGE_SIZE)
  const paged=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE)
  const counts={ all:(applications??[]).length, active:(applications??[]).filter(a=>!['draft','declined','withdrawn','funded'].includes(a.status)).length, funded:(applications??[]).filter(a=>a.status==='funded').length }

  const handleDeleteConfirm=async()=>{
    if(!confirmDelete)return
    const{id,ref}=confirmDelete; setConfirmDelete(null); setDeleting(id)
    try{ await loanService.deleteDraft(id); qc.invalidateQueries({queryKey:['my-applications']}); toast.success('Draft deleted',`${ref} has been removed.`) }
    catch{ toast.error('Delete failed','Please try again.') }
    finally{ setDeleting(null) }
  }

  if(isLoading)return<div className="flex items-center justify-center py-24"><LoadingSpinner size="lg" label="Loading applications…"/></div>
  if(isError)return(
    <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center max-w-md mx-auto">
      <ExclamationCircleIcon className="h-10 w-10 text-red-400 mx-auto mb-3"/>
      <p className="font-semibold text-red-700 mb-2">Failed to load applications</p>
      <button onClick={()=>refetch()} className="btn-secondary text-sm mt-2">Try Again</button>
    </div>
  )

  return(
    <motion.div initial={{opacity:0}} animate={{opacity:1}} className="space-y-6 max-w-screen-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">My Applications</h2>
          <p className="text-gray-500 text-sm mt-1">Track and manage all your loan applications.</p>
        </div>
        <button onClick={()=>navigate('/portal/apply')} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-navy transition-colors" style={{background:'linear-gradient(135deg,#0f1f4d,#1e3a8a)'}}>
          <PlusCircleIcon className="h-5 w-5"/>New Application
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          {l:'Total', v:counts.all,    cls:'border-brand-950/15 bg-brand-950/[0.02] text-brand-950'},
          {l:'Active',v:counts.active, cls:'border-amber-200 bg-amber-50/50 text-amber-800'},
          {l:'Funded',v:counts.funded, cls:'border-emerald-200 bg-emerald-50/50 text-emerald-800'},
        ].map(s=>(
          <div key={s.l} className={`rounded-2xl border p-4 text-center ${s.cls}`}>
            <p className="text-2xl font-display font-bold">{s.v}</p>
            <p className="text-xs font-semibold mt-0.5 uppercase tracking-wider">{s.l}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none"/>
          <input type="search" placeholder="Search by reference or loan type…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} className="input-field pl-9"/>
        </div>
        <div className="relative flex-shrink-0">
          <FunnelIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none"/>
          <select value={filterStatus} onChange={e=>{setFilterStatus(e.target.value);setPage(1)}} className="input-field pl-9 pr-8 appearance-none cursor-pointer w-48">
            <option value="all">All Statuses</option>
            {ALL_STATUSES.map(s=><option key={s} value={s}>{statusCfg[s]?.label??s}</option>)}
          </select>
        </div>
      </div>

      {/* Cards */}
      {paged.length>0?(
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {paged.map((app,idx)=>(
              <div key={app.id} className={deleting===app.id?'opacity-50 pointer-events-none':''}>
                <ApplicationCard app={app} delay={idx*0.04} onDelete={(id,ref)=>setConfirmDelete({id,ref})}/>
              </div>
            ))}
          </div>
          {totalPages>1&&(
            <div className="flex items-center justify-center gap-3 pt-2">
              <button disabled={page===1} onClick={()=>setPage(p=>p-1)} className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">Previous</button>
              <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
              <button disabled={page===totalPages} onClick={()=>setPage(p=>p+1)} className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">Next</button>
            </div>
          )}
        </>
      ):(
        <div className="bg-white rounded-2xl border border-gray-100 shadow-premium p-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center mx-auto mb-4">
            <DocumentTextIcon className="h-8 w-8 text-gray-300"/>
          </div>
          <p className="font-semibold text-gray-500 mb-2">No applications found</p>
          <p className="text-sm text-gray-400 mb-6">{search||filterStatus!=='all'?'Try adjusting your filters.':'Start your first application today.'}</p>
          <button onClick={()=>navigate('/portal/apply')} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-navy" style={{background:'linear-gradient(135deg,#0f1f4d,#1e3a8a)'}}>
            <PlusCircleIcon className="h-4 w-4"/>Apply Now
          </button>
        </div>
      )}

      <ConfirmDialog open={!!confirmDelete} title="Delete Draft Application"
        message={`Are you sure you want to delete ${confirmDelete?.ref??''}? This cannot be undone.`}
        confirmLabel="Delete" variant="danger" onConfirm={handleDeleteConfirm} onCancel={()=>setConfirmDelete(null)}/>
    </motion.div>
  )
}
