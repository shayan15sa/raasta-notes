import { createContext, useContext } from 'react'

export type Language = 'en' | 'fa'

export const LanguageContext = createContext<Language>('en')

const fa: Record<string, string> = {
  'Unsaved edits. Discard and switch workspaces?':
    'تغییرات ذخیره نشده‌اند. کنار گذاشته شوند و فضای کاری تغییر کند؟',
  'Open cloud workspace': 'باز کردن فضای کاری ابری',
  'Everyone with the key can edit all notes in this workspace. A copy stays on this device.':
    'هرکس کلید را داشته باشد می‌تواند تمام یادداشت‌های این فضا را ویرایش کند. یک نسخه در این دستگاه می‌ماند.',
  'Sync server': 'سرور همگام‌سازی',
  'Workspace key': 'کلید فضای کاری',
  'Live collaboration': 'همکاری زنده',
  'Open live editor': 'باز کردن ویرایشگر زنده',
  'Invite an existing account to this note only. Check the address with the person first. Emails are unverified.':
    'فقط این یادداشت را با یک حساب موجود به اشتراک بگذارید. ایمیل‌ها تأیید نشده‌اند. ابتدا نشانی را با خود شخص بررسی کنید.',
  'Invitations appear under Cloud account → Shared with me.': 'دعوت‌ها در حساب ابری، بخش «اشتراک‌گذاری با من» نمایش داده می‌شوند.',
  'Collaborator email': 'ایمیل همکار',
  'Access level': 'سطح دسترسی',
  Viewer: 'بیننده',
  Editor: 'ویرایشگر',
  Invite: 'دعوت',
  'Remove access': 'لغو دسترسی',
  'Shared with me': 'اشتراک‌گذاری با من',
  'Refresh invitations': 'تازه‌سازی دعوت‌ها',
  'No shared notes yet.': 'هنوز یادداشتی با شما به اشتراک گذاشته نشده است.',
  'No account found for this email.': 'حسابی با این ایمیل پیدا نشد.',
  'You already own this note.': 'شما مالک این یادداشت هستید.',
  'Note unavailable. Wait for sync and try again.': 'یادداشت در دسترس نیست. پس از همگام‌سازی دوباره تلاش کنید.',
  'Live Markdown': 'مارک‌داون زنده',
  'Access changed': 'دسترسی تغییر کرد',
  'Access changed. Close this session and reopen the note if you still have access.':
    'دسترسی تغییر کرد. این نشست را ببندید و اگر هنوز دسترسی دارید یادداشت را دوباره باز کنید.',
  'Connection lost. Editing will resume when you reconnect.': 'ارتباط قطع شد. پس از اتصال دوباره می‌توانید ویرایش کنید.',
  'Some live edits have not synced. Leave and discard them?': 'برخی تغییرات همگام نشده‌اند. خارج شوید و تغییرات را کنار بگذارید؟',
  'Leave live session': 'خروج از نشست زنده',
  You: 'شما',
  Markdown: 'مارک‌داون',
  Preview: 'پیش‌نمایش',
  'Cloud account': 'حساب ابری',
  'Cloud workspaces': 'فضاهای کاری ابری',
  'Sign in to sync your private workspaces.': 'برای همگام‌سازی فضاهای کاری خصوصی خود وارد شوید.',
  Email: 'ایمیل',
  Password: 'گذرواژه',
  'Log in': 'ورود',
  'Log out': 'خروج از حساب',
  'Create account': 'ایجاد حساب',
  'Back to log in': 'بازگشت به ورود',
  Register: 'ثبت‌نام',
  Close: 'بستن',
  Cancel: 'انصراف',
  'Loading workspaces…': 'در حال بارگیری فضاهای کاری…',
  'No cloud workspaces yet.': 'هنوز فضای کاری ابری ندارید.',
  'Create workspace': 'ایجاد فضای کاری',
  'Your session expired. Log out and sign in again.':
    'نشست شما منقضی شده است. از حساب خارج شوید و دوباره وارد شوید.',
  'Signed out of this tab. The server could not end the session.':
    'از حساب در این زبانه خارج شدید. پایان دادن به نشست روی سرور ممکن نشد.',
  'Enter a valid email address.': 'نشانی ایمیل معتبری وارد کنید.',
  'Password must be 8 to 128 characters.': 'گذرواژه باید بین ۸ تا ۱۲۸ نویسه باشد.',
  'An account already uses this email address.': 'این نشانی ایمیل قبلاً برای حسابی استفاده شده است.',
  'Invalid email or password.': 'ایمیل یا گذرواژه نادرست است.',
  'Workspace name must be 1 to 120 characters.': 'نام فضای کاری باید بین ۱ تا ۱۲۰ نویسه باشد.',
  'Workspace name must be 1 to 120 characters and contain no control characters.':
    'نام فضای کاری باید بین ۱ تا ۱۲۰ نویسه باشد و نویسهٔ کنترلی نداشته باشد.',
  'Account not found.': 'حساب پیدا نشد.',
  'Published snapshots stay accessible until you revoke their links in Share notes.':
    'نسخه‌های منتشرشده تا وقتی پیوندهایشان را در بخش اشتراک‌گذاری یادداشت‌ها لغو نکنید در دسترس می‌مانند.',
  'Please log in again.': 'دوباره وارد حساب شوید.',
  'Workspace name contains invalid characters.': 'نام فضای کاری نویسهٔ نامعتبر دارد.',
  'Too many attempts. Try again in a minute.': 'تعداد تلاش‌ها زیاد است. یک دقیقهٔ دیگر دوباره تلاش کنید.',
  'Request too large.': 'حجم درخواست بیش از حد مجاز است.',
  'Invalid content.': 'محتوای یادداشت نامعتبر است.',
  'Invalid title.': 'عنوان یادداشت نامعتبر است.',
  'Cloud request failed.': 'درخواست ابری انجام نشد.',
  'Use wss:// or a local ws:// address.': 'از نشانی wss:// یا نشانی محلی ws:// استفاده کنید.',
  'Cannot reach sync server.': 'اتصال به سرور همگام‌سازی ممکن نیست.',
  'Access denied': 'دسترسی رد شد',
  'Connecting…': 'در حال اتصال…',
  'Syncing…': 'در حال همگام‌سازی…',
  Connected: 'متصل',
  Offline: 'آفلاین',
  Connect: 'اتصال',
  'Delete on all devices?': 'از همهٔ دستگاه‌ها حذف شود؟',
  Workspaces: 'فضاهای کاری',
  Browser: 'مرورگر',
  'Open local folder': 'باز کردن پوشه محلی',
  'Open Markdown file': 'باز کردن فایل مارک‌داون',
  'New browser workspace': 'فضای کاری جدید در مرورگر',
  'Workspace name': 'نام فضای کاری',
  'Refresh from disk': 'تازه‌سازی از دیسک',
  'Forget access': 'فراموش کردن دسترسی',
  'On disk': 'روی دیسک',
  'Move this file to .raasta-trash?': 'فایل به پوشهٔ .raasta-trash منتقل شود؟',
  'Only empty local folders can be deleted.': 'فقط پوشه‌های محلی خالی را می‌توان حذف کرد.',
  'File changed on disk. Export your draft and reload from disk.':
    'فایل روی دیسک تغییر کرده است. پیش‌نویس را برون‌بری و فایل را دوباره بارگیری کنید.',
  'Reload from disk': 'بارگیری مجدد از دیسک',
  'Discard this draft and reload from disk?': 'پیش‌نویس کنار گذاشته شود و فایل از دیسک بارگیری شود؟',
  'Open the containing folder to manage files.': 'برای مدیریت فایل‌ها پوشهٔ حاوی فایل را باز کنید.',
  'Folder or file access denied.': 'اجازهٔ دسترسی به فایل یا پوشه داده نشد.',
  'Direct folder access requires a supported desktop browser and HTTPS or localhost.':
    'دسترسی مستقیم به پوشه به مرورگر دسکتاپ سازگار و HTTPS یا localhost نیاز دارد.',
  'Invalid filename.': 'نام فایل نامعتبر است.',
  'That name is already in use.': 'این نام قبلاً استفاده شده است.',
  'Invalid YAML frontmatter.': 'فرادادهٔ YAML نامعتبر است.',
  'Unsupported YAML tags.': 'قالب برچسب‌های YAML پشتیبانی نمی‌شود.',
  'Unclosed YAML frontmatter.': 'بخش فرادادهٔ YAML بسته نشده است.',

  // App & Workspace
  'Raasta Notes': 'یادداشت‌های راستا',
  'Cannot open local storage. Check your browser storage permissions and reload.':
    'دسترسی به حافظه محلی ممکن نیست. مجوزهای ذخیره‌سازی مرورگر را بررسی کنید و صفحه را دوباره بارگذاری کنید.',
  'Opening notes…': 'در حال باز کردن یادداشت‌ها…',
  'Could not organize notes.': 'سازمان‌دهی یادداشت‌ها انجام نشد.',
  'Could not complete the action.': 'انجام این عملیات ممکن نشد.',
  'Permanently delete this note from this device?': 'این یادداشت برای همیشه از این دستگاه حذف شود؟',
  'This note changed in another tab. Reload before deleting.':
    'این یادداشت در زبانه دیگری تغییر کرده است. پیش از حذف، صفحه را دوباره بارگذاری کنید.',
  'Close notes': 'بستن یادداشت‌ها',
  'Toggle notes': 'نمایش یا پنهان کردن یادداشت‌ها',
  'New note': 'یادداشت جدید',
  'New note in': 'یادداشت جدید در',
  'Search notes': 'جست‌وجوی یادداشت‌ها',
  Search: 'جست‌وجو',
  'Clear filters': 'پاک کردن فیلترها',
  Notes: 'یادداشت‌ها',
  Untitled: 'بدون عنوان',
  'Empty note': 'یادداشت خالی',
  'No matching notes': 'یادداشتی مطابق جست‌وجو یافت نشد',
  'No notes here': 'یادداشتی اینجا نیست',
  'Import Markdown': 'درون‌ریزی مارک‌داون',
  'Saved locally': 'به‌صورت محلی ذخیره شد',
  'Saving…': 'در حال ذخیره…',
  'Update app': 'به‌روزرسانی برنامه',
  'Edit note': 'ویرایش یادداشت',
  'Reading view': 'نمای مطالعه',
  'Toggle reading view (Ctrl/⌘ E)': 'تغییر نمای مطالعه (Ctrl/⌘ E)',
  Edit: 'ویرایش',
  Read: 'مطالعه',
  'Export Markdown': 'برون‌ریزی مارک‌داون',
  Export: 'برون‌ریزی',
  'Delete note': 'حذف یادداشت',
  'Changed in another tab. Export your draft before reloading.':
    'در زبانه دیگری تغییر کرده است. پیش از بارگذاری مجدد، از پیش‌نویس خود برون‌ریزی بگیرید.',
  'Save failed. Export your draft to keep a copy.':
    'ذخیره ناموفق بود. برای نگهداری یک نسخه، از پیش‌نویس خود برون‌ریزی بگیرید.',
  'Note title': 'عنوان یادداشت',
  'Start writing…': 'شروع به نوشتن کنید…',

  // Organize & Folders
  Files: 'فایل‌ها',
  'Collapse all': 'بستن همه',
  'Expand all': 'باز کردن همه',
  'All notes': 'همه یادداشت‌ها',
  Unfiled: 'بدون پوشه',
  Folders: 'پوشه‌ها',
  'New folder': 'پوشه جدید',
  'New subfolder': 'زیرپوشه جدید',
  'Folder name': 'نام پوشه',
  'Parent folder': 'پوشه والد',
  Root: 'ریشه',
  Save: 'ذخیره',
  'Cancel folder': 'انصراف',
  Rename: 'تغییر نام',
  'Delete folder': 'حذف پوشه',
  'Move folder': 'جابه‌جایی پوشه',
  'Delete this folder? Its notes will move to Unfiled.':
    'این پوشه حذف شود؟ یادداشت‌های آن به «بدون پوشه» منتقل می‌شوند.',
  'Delete this folder? Its notes and subfolders will move up one level.':
    'این پوشه حذف شود؟ یادداشت‌ها و زیرپوشه‌های آن یک سطح بالاتر منتقل می‌شوند.',
  Tags: 'برچسب‌ها',
  'Move to folder': 'انتقال به پوشه',
  'Remove tag': 'حذف برچسب',
  'Add tag': 'افزودن برچسب',
  Add: 'افزودن',

  // Settings
  Settings: 'تنظیمات',
  'Close settings': 'بستن تنظیمات',
  Appearance: 'ظاهر',
  Fonts: 'فونت‌ها',
  Language: 'زبان',
  'Layout direction': 'جهت چیدمان',
  Automatic: 'خودکار',
  'Left to right': 'چپ‌به‌راست',
  'Right to left': 'راست‌به‌چپ',

  // Errors & Validation (markdown.ts, db.ts, organization.ts)
  'Invalid file': 'فایل نامعتبر است',
  'Unsupported file type: expected .md, .markdown, or .txt':
    'نوع فایل پشتیبانی نمی‌شود: پسوند فایل باید ‎.md، ‎.markdown یا ‎.txt باشد',
  'Folder no longer exists.': 'این پوشه دیگر وجود ندارد.',
  'That folder already exists.': 'پوشه‌ای با این نام از قبل وجود دارد.',
  'Note was deleted.': 'این یادداشت حذف شده است.',
  'Enter a name without slashes or control characters.':
    'نامی بدون اسلش یا کاراکترهای کنترلی وارد کنید.',
  'A folder cannot contain itself.': 'یک پوشه نمی‌تواند درون خودش قرار بگیرد.',
}

const identity = (english: string) => english
const translateFa = (english: string) => (Object.hasOwn(fa, english) ? fa[english] : english)

export function useT(): (english: string) => string {
  return useContext(LanguageContext) === 'fa' ? translateFa : identity
}
