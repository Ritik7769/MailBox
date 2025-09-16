// Simple Gmail-like demo (no backend). Uses localStorage to persist emails.

const STORAGE_KEY = 'gmailClone_emails_v1';

// --- Mock starter data (only first run) ---
const starter = [
  { id: id(), from: 'Ritik Agrahari', to:'me@example.com', subject:'Welcome to the demo', body:'This is a demo Gmail clone built with HTML/CSS/JS.\nTry compose, search, archive, delete and star.', date: nowOffset(-1), folder:'inbox', starred:false, labels: ['work'], unread:true },
  { id: id(), from: 'Team Notifications', to:'me@example.com', subject:'Weekly report ready', body:'Your weekly report has been generated. Open it to review team KPIs.', date: nowOffset(-2), folder:'inbox', starred:false, labels: ['work'], unread:true },
  { id: id(), from: 'Bank Alerts', to:'me@example.com', subject:'Payment received', body:'We received your payment of ₹4,500.', date: nowOffset(-5), folder:'inbox', starred:false, labels: ['finance'], unread:false },
  { id: id(), from: 'Friend', to:'me@example.com', subject:'Weekend plan?', body:'Are you free this Saturday? Let\'s catch up!', date: nowOffset(-3), folder:'inbox', starred:true, labels: ['personal'], unread:false },
];

// helpers
function id(){ return 'm_'+Math.random().toString(36).slice(2,9) }
function nowOffset(days=0){ return new Date(Date.now() - days*24*60*60*1000).toISOString() }

// load/save
function loadEmails(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(!raw){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(starter));
    return starter.slice();
  }
  try{ return JSON.parse(raw) }catch(e){ return [] }
}
function saveEmails(arr){ localStorage.setItem(STORAGE_KEY, JSON.stringify(arr)) }

let emails = loadEmails();
let currentFolder = 'inbox';
let currentLabel = null;
let currentEmailId = null;

// elements
const emailList = document.getElementById('emailList');
const inboxCount = document.getElementById('inboxCount');
const sentCount = document.getElementById('sentCount');
const starCount = document.getElementById('starCount');
const archCount = document.getElementById('archCount');
const trashCount = document.getElementById('trashCount');
const currentView = document.getElementById('currentView');

const detailPane = document.getElementById('detailPane');
const detailArticle = document.querySelector('.email-detail');
const detailSubject = document.getElementById('detailSubject');
const detailFrom = document.getElementById('detailFrom');
const detailDate = document.getElementById('detailDate');
const detailBody = document.getElementById('detailBody');

const composeModal = document.getElementById('composeModal');
const composeBtn = document.getElementById('composeBtn');
const closeCompose = document.getElementById('closeCompose');
const sendBtn = document.getElementById('sendBtn');

// toolbar buttons
const searchInput = document.getElementById('search');
const refreshBtn = document.getElementById('refreshBtn');
const selectAll = document.getElementById('selectAll');
const archiveBtn = document.getElementById('archiveBtn');
const deleteBtn = document.getElementById('deleteBtn');
const markReadBtn = document.getElementById('markReadBtn');
const starBtn = document.getElementById('starBtn');

// compose inputs
const toInput = document.getElementById('toInput');
const subjectInput = document.getElementById('subjectInput');
const bodyInput = document.getElementById('bodyInput');
const labelSelect = document.getElementById('labelSelect');

// init
renderCounts();
renderList();
attachEvents();

function attachEvents(){
  // sidebar folders
  document.querySelectorAll('.folders button').forEach(btn=>{
    btn.addEventListener('click', (e)=>{
      document.querySelectorAll('.folders button').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      currentFolder = btn.dataset.folder;
      currentLabel = null;
      currentView.textContent = capitalize(currentFolder);
      renderList();
      clearDetail();
    });
  });
  // labels
  document.querySelectorAll('.labels button').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      currentLabel = btn.dataset.label;
      currentFolder = null;
      document.querySelectorAll('.folders button').forEach(b=>b.classList.remove('active'));
      currentView.textContent = 'Label: '+capitalize(currentLabel);
      renderList();
      clearDetail();
    });
  });

  composeBtn.addEventListener('click', ()=> openCompose());
  closeCompose.addEventListener('click', ()=> closeComposeModal());
  sendBtn.addEventListener('click', sendEmail);

  refreshBtn.addEventListener('click', ()=> { emails = loadEmails(); renderList(); renderCounts(); });

  searchInput.addEventListener('input', ()=> renderList());

  archiveBtn.addEventListener('click', bulkArchive);
  deleteBtn.addEventListener('click', bulkDelete);
  markReadBtn.addEventListener('click', bulkMarkRead);
  starBtn.addEventListener('click', bulkStar);

  selectAll.addEventListener('change', (e)=>{
    document.querySelectorAll('.email-row input[type=checkbox]').forEach(cb=> cb.checked = e.target.checked);
  });

  // detail actions
  document.getElementById('detailArchive').addEventListener('click', ()=> detailAction('archive'));
  document.getElementById('detailDelete').addEventListener('click', ()=> detailAction('trash'));
  document.getElementById('detailReply').addEventListener('click', ()=> {
    openCompose();
    const mail = emails.find(m=> m.id === currentEmailId);
    toInput.value = mail.from;
    subjectInput.value = 'Re: '+mail.subject;
    bodyInput.value = '\n\n---\n'+mail.body;
  });
}

// render counts for sidebar
function renderCounts(){
  inboxCount.textContent = emails.filter(e=> e.folder==='inbox').length;
  sentCount.textContent = emails.filter(e=> e.folder==='sent').length;
  starCount.textContent = emails.filter(e=> e.starred).length;
  archCount.textContent = emails.filter(e=> e.folder==='archive').length;
  trashCount.textContent = emails.filter(e=> e.folder==='trash').length;
}

// render email list
function renderList(){
  const q = (searchInput.value || '').toLowerCase().trim();
  let list = emails.slice().sort((a,b)=> new Date(b.date) - new Date(a.date));

  if(currentFolder) list = list.filter(e=> e.folder===currentFolder);
  if(currentLabel) list = list.filter(e=> (e.labels||[]).includes(currentLabel));

  if(q){
    list = list.filter(e=>{
      return (e.from||'').toLowerCase().includes(q) ||
             (e.subject||'').toLowerCase().includes(q) ||
             (e.body||'').toLowerCase().includes(q);
    });
  }

  emailList.innerHTML = '';
  if(list.length===0){
    emailList.innerHTML = '<li style="padding:20px;color:#6b7280">No messages</li>';
    return;
  }

  list.forEach(m=>{
    const li = document.createElement('li');
    li.className = 'email-row';
    li.dataset.id = m.id;
    li.innerHTML = `
      <input type="checkbox" data-id="${m.id}" style="margin-right:10px" />
      <div class="email-left">${(m.from||'')[0]||'U'}</div>
      <div class="email-meta">
        <div style="display:flex;align-items:center;gap:8px">
          <div class="email-sub">${escapeHtml(m.from)} - ${escapeHtml(m.subject)}</div>
          <div class="email-time">${timeAgo(m.date)}</div>
        </div>
        <div class="email-snippet">${escapeHtml((m.body||'').slice(0,120))}${(m.body||'').length>120?'...':''}</div>
      </div>
      <div style="margin-left:8px;display:flex;flex-direction:column;gap:6px;align-items:flex-end">
        <button class="star-btn" title="star">${m.starred?'★':'☆'}</button>
      </div>
    `;
    // click open
    li.addEventListener('click', (e)=>{
      if(e.target.tagName === 'INPUT' || e.target.classList.contains('star-btn')) return;
      openDetail(m.id);
    });
    // star toggle
    li.querySelector('.star-btn').addEventListener('click', (ev)=>{
      ev.stopPropagation();
      toggleStar(m.id);
      renderList();
      renderCounts();
    });

    emailList.appendChild(li);
  });
}

// open email detail
function openDetail(id){
  currentEmailId = id;
  const mail = emails.find(m=> m.id===id);
  if(!mail) return;
  mail.unread = false;
  saveEmails(emails);
  renderCounts();

  detailArticle.style.display = '';
  detailArticle.querySelector('.empty-detail')?.remove?.();
  detailSubject.textContent = mail.subject;
  detailFrom.textContent = `From: ${mail.from} • To: ${mail.to}`;
  detailDate.textContent = new Date(mail.date).toLocaleString();
  detailBody.textContent = mail.body;
  detailPane.scrollTop = 0;
}

// clear detail
function clearDetail(){
  currentEmailId = null;
  detailArticle.style.display = 'none';
  document.querySelector('.empty-detail')?.remove?.();
  const empty = document.createElement('div');
  empty.className = 'empty-detail';
  empty.innerHTML = `<h3>Select an email to read</h3><p>Or click Compose to write a new message.</p>`;
  detailPane.appendChild(empty);
}

// compose modal controls
function openCompose(){
  composeModal.setAttribute('aria-hidden','false');
  toInput.value=''; subjectInput.value=''; bodyInput.value=''; labelSelect.value='';
}
function closeComposeModal(){
  composeModal.setAttribute('aria-hidden','true');
}

// send email
function sendEmail(){
  const to = toInput.value.trim() || 'recipient@example.com';
  const subject = subjectInput.value.trim() || '(no subject)';
  const body = bodyInput.value.trim() || '';
  const label = labelSelect.value || '';

  const mail = {
    id: id(),
    from: 'Me',
    to,
    subject,
    body,
    date: new Date().toISOString(),
    folder: 'sent',
    starred:false,
    labels: label? [label] : [],
    unread:false
  };
  emails.unshift(mail);
  saveEmails(emails);
  renderCounts();
  renderList();
  closeComposeModal();
}

// actions
function bulkAction(fn){
  const checked = Array.from(document.querySelectorAll('.email-row input[type=checkbox]')).filter(cb=>cb.checked).map(cb=>cb.dataset.id);
  if(checked.length===0) return alert('Select messages first');
  checked.forEach(id => fn(id));
  saveEmails(emails); renderList(); renderCounts(); selectAll.checked=false;
}
function bulkArchive(){ bulkAction(id => moveTo(id,'archive')) }
function bulkDelete(){ bulkAction(id => moveTo(id,'trash')) }
function bulkMarkRead(){ bulkAction(id => markRead(id,true)) }
function bulkStar(){ bulkAction(id => toggleStar(id)) }

function detailAction(action){
  if(!currentEmailId) return;
  if(action==='archive') moveTo(currentEmailId,'archive');
  if(action==='trash') moveTo(currentEmailId,'trash');
  saveEmails(emails); renderList(); renderCounts(); clearDetail();
}

// helpers for actions
function moveTo(mailId, folder){
  emails = emails.map(m => m.id===mailId ? {...m, folder} : m);
}
function markRead(mailId, val=true){
  emails = emails.map(m => m.id===mailId ? {...m, unread: !(!val)} : m);
}
function toggleStar(mailId){
  emails = emails.map(m => m.id===mailId ? {...m, starred: !m.starred} : m);
}

// util
function saveEmails(arr){ localStorage.setItem(STORAGE_KEY, JSON.stringify(arr)); emails = arr; }
function capitalize(s){ return s? s.charAt(0).toUpperCase()+s.slice(1):'' }
function escapeHtml(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') }

// small time ago
function timeAgo(iso){
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime())/1000;
  if(diff < 60) return Math.floor(diff)+'s';
  if(diff < 3600) return Math.floor(diff/60)+'m';
  if(diff < 86400) return Math.floor(diff/3600)+'h';
  return d.toLocaleDateString();
}

// ensure UI initial detail empty
clearDetail();
renderCounts();
renderList();
