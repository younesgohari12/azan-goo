# قرارداد API پنل مدیریت لاگینوا — schema 1، نسخه 1.6.0

## میزبان و احراز هویت
پنل مدیریت یک برنامه داخل wp-admin است، نه یک سرویس Base44 مستقل. فایل‌های نهایی در assets/admin-app/admin-app.js و assets/admin-app/admin-app.css قرار می‌گیرند. در صورت وجود هر دو، PHP ریشه #loginova-admin-app را می‌سازد و آنها را بارگذاری می‌کند. مسیر admin.php?page=loginova&legacy=1 همیشه پنل کلاسیک را نگه می‌دارد. نسخه فعلی عمداً فایل‌های طراحی جدید را ندارد.

- فقط کاربر دارای manage_options؛ فهرست و خروجی کاربران علاوه بر آن list_users.
- درخواست POST به admin-ajax.php با body از نوع x-www-form-urlencoded شامل action=loginova_admin_api، nonce، op و payload (JSON string).
- WordPress کوکی نشست و nonce را بررسی می‌کند. هیچ wp_ajax_nopriv برای API مدیریت ثبت نشده است.
- URL و nonce توسط PHP در window.LOGINOVA_ADMIN_CONFIG تزریق می‌شوند؛ کلید API پیامک هرگز به مرورگر برگردانده نمی‌شود.
- استفاده ترجیحی: await window.LoginovaAdmin.request('bootstrap',{}).
- پاسخ موفق WP: {"success":true,"data":{...}}؛ خطا: {"success":false,"data":{"code":"...","message":"...","field":"..."}} با HTTP status واقعی. لایه bridge در موفقیت data را برمی‌گرداند و در خطا Error با code/status/field می‌دهد.
- هر تغییر تنظیمات revision آخرین state را می‌خواهد. 409 conflict: bootstrap تازه، هشدار عدم ذخیره و بازبینی تغییرات کاربر. در confirm_risk از کاربر تأیید آگاهانه بگیرید و همان درخواست را با confirm_risk:true ارسال کنید. به‌صورت خودکار تأیید/تکرار نکنید.
- هیچ رمز، لیست کاربران، nonce یا کلید پیامکی در localStorage، سرویس ابری، analytics یا لاگ مرورگر ذخیره نشود.
- در عملیات پرهزینه و تغییرات، double-submit را مسدود کنید. شبکه خطا و timeout را به عنوان نتیجه نامعلوم نشان دهید و خودکار تکرار نکنید.

## API و ورودی‌ها

| op | payload | data موفق |
|---|---|---|
| bootstrap | {} | settings, revision, status, schema, version, groups, defaults, providers[], roles[], columns, urls, shortcodes |
| settings.save | {revision,patch,confirm_risk?:true} | settings, revision, status (حالت ذخیره‌شده) |
| sms.save | {revision,patch:{provider,sender,pattern,parameter},secret?:string} | state؛ secret خالی یعنی حفظ کلید در صورت سازگاری |
| sms.clear | {revision,confirm:true} | state |
| sms.test | {mobile,confirm:true} | accepted:true,message,status؛ پذیرفتن سرویس نه تحویل قطعی |
| email.test | {email,confirm:true} | accepted:true,message؛ پذیرش wp_mail نه تحویل قطعی |
| dashboard | {} | counts, period_days:30,days:[{date,count}],methods,recent,status |
| reports.list | {page:1,limit:25,event:"",result:"",provider:"",from:"",to:""} | items[{event,result,provider,created(unix seconds)}],page,limit,has_more,filters |
| users.list | {page:1,limit:25,role:"",search:"",verified:"all"} | items[{id,name,username,email,mobile,billing,roles,registered}],page,limit,total,has_more |
| content.search | {kind:"pages" یا "content" یا "terms", search:"",page:1,limit:25,ids?:[...]} | items[{id,label,type}],page,limit,has_more |
| page.create | {revision} | state؛ ساخت اختیاری برگه دارای شورت‌کد |
| settings.import.preview | {json:"محتوای فایل JSON"} | token,revision,changed[],warnings[],expires_in:600 |
| settings.import.apply | {revision,token,confirm:true,confirm_risk?:true} | state |
| settings.restore | {revision,confirm:true,confirm_risk?:true} | state,warnings |
| migration.preview | {csv:"user_id,mobile\n..."} | token,items[{uid,mobile_masked,error}],ready,rejected,expires_in:600 |
| migration.apply | {token,confirm:true} | applied,skipped,verified:false |
| migration.rollback | {confirm:true} | restored,skipped,failed |

شماره جستجو در users.list اگر شماره موبایل معتبر کامل باشد، بر اساس موبایل **تأییدشده** جستجو می‌شود؛ در غیر این صورت جستجوی نام نمایشی، نام کاربری یا ایمیل. verified یکی از all/yes/no است. billing شماره صورتحساب است و الزاماً تأییدشده نیست. صفحه‌بندی کاربران و گزارش‌ها حداکثر ۱۰۰ ردیف. گزارش‌ها تاریخ میلادی YYYY-MM-DD را به API بدهند (رابط می‌تواند شمسی نمایش دهد)؛ زمان created بر حسب ثانیه Unix است. محتوا: pages برای انتخاب مقصد؛ content شامل برگه، نوشته و محصول؛ terms دسته نوشته و محصول. ids برای خواندن برچسب موارد از قبل انتخاب‌شده. از جستجوی رسانه وردپرس (wp.media) برای تصاویر استفاده شود؛ ID تصویر ذخیره می‌شود.

## شکل state
settings: کلیدها طبق جدول بعدی؛ مقدار بولی ممکن است 0/1 باشد، قبل از نمایش normalize کنید. طراحی‌ها و نگاشت‌ها در صورت خالی بودن می‌توانند از PHP به شکل [] بیایند؛ در JS به شیء تبدیل شوند. revision رشته مات و فقط برای تشخیص تداخل است.

status:
- https (امکان اجرای لاگینوا؛ شامل حالت dev)، ssl (HTTPS واقعی)، password، email_enabled، sms_enabled
- sms_key_saved، sms_key_managed (تعریف در wp-config؛ قابل حذف/تغییر از پنل نیست)، sms_key_storage_available، sms_test:null یا {accepted,at}
- registration_wp، registration_woo (صرفاً وضعیت عضویت استاندارد)، registration_ready، reset_ready، login_methods[]، registration_methods[]، reset_methods[]، mfa_ready (bool)، mfa_channels[] (sms_otp/email_otp)
- woo، digits، custom_page (URL یا رشته خالی)، xlsx (وجود PharData)، users_allowed، backup، migration_backup

providers: {id,label,supported,pattern_only,secret_format}؛ supported یعنی Adapter در نسخه موجود است، نه تست سرویس واقعی یا تحویل تأییدشده. نیک SMS و مدیر پیامک در صورت نبود Adapter غیرفعال‌اند. secret_format ملی پیامک username:password است. فراز فقط الگو. تغییر ارائه‌دهنده ورود پیامکی را غیرفعال می‌کند تا مدیر مجدداً پس از تست فعال کند.

dashboard: counts={login_ok,login_failed,register_ok,otp_send_ok,sms_failed}؛ ۳۰ روز. methods={password,email,mobile,other}؛ days در ۷ روز اخیر به منطقه زمانی سایت. هیچ عدد تصادفی یا نرخ موفقیت ساختگی از این داده‌ها نسازید.

## تنظیمات مجاز برای patch
کلیدهای دیگری قبول نمی‌شوند. فقط تغییرات همان بخش را بفرستید؛ داده ذخیره شده از پاسخ سرور منبع حقیقت است. برای تغییر ارائه‌دهنده حتماً sms.save. گروه design شامل متن‌ها و فیلدهاست.

| گروه | کلید و نوع |
|---|---|
| general | replace_login,replace_admin,replace_register,replace_reset (bool), page_id (ID/0) |
| auth | password,email_otp,sms_otp,registration,reset_otp,mfa_enabled,set_password,remember (bool); registration_channels/recovery_channels:inherit/sms/email/both; mfa_channel:auto/sms/email; default_method:password/email_otp/sms_otp; password_identifiers:{username,email,mobile} bool |
| design | theme:"1"/"2"/"3"; woo_theme:"inherit"/"1"/"2"/"3"; designs:{"1":{primary,secondary,logo,background,radius,shadow,font,size},...}; texts:{کلید:رشته} بر اساس defaults.texts؛ fields:{first_name,last_name,username,terms} هر کدام {enabled,required,placeholder,min,max} |
| sms | provider,sender,pattern,parameter (string)؛ secret جداگانه در sms.save |
| messages | email_subject,message (string)، messages:{login,register,reset,mobile_change} هر کدام {body,pattern} |
| woo | woo_account,woo,woo_modal,woo_sync (bool) |
| access | required:"none"/"all"/"selected"/"account"/"checkout"; protected,exceptions,protected_terms (آرایه ID)؛ redirect,register_redirect,logout_redirect,reset_redirect (ID/0)؛ role_redirects:{role:ID} |
| security | ttl:120..600 ثانیه، cooldown:30..180 ثانیه، daily:10..1000، retention:1..90 روز، attempts:3..8 |

رنگ HEX یا رشته خالی، logo/background عدد 0 یعنی بدون تصویر، radius/size/shadow عدد یا خالی برای مرجع، font یکی از "", Tahoma, Arial, sans-serif (خالی یعنی فونت مرجع؛ Vazirmatn محلی). radius 0..60، shadow 0..100، size 12..22. min/max طول فیلدها، 0..100 و 1..200. terms فقط enabled/required. ثبت‌نام لاگینوا با گزینه صریح registration و روش تأیید آماده فعال است، بدون تغییر گزینه‌های عضویت استاندارد. بازیابی هنگام replace_reset با لینک ایمیلی وردپرس داخل طرح نمایش داده می‌شود و در صورت reset_otp روش‌های OTP آماده نیز قابل انتخاب‌اند. سیستم اجازه خاموش کردن تمام روش‌ها را نمی‌دهد و روش پیش‌فرض باید فعال باشد. ورود مدیر فقط رمز استاندارد. فیلدهای شناسه و OTP لازم بر حسب روش ورود تعیین می‌شوند، حذف آنها مجاز نیست. فرم‌ساز فعلاً ترتیب دلخواه فیلد ندارد؛ فقط فعال‌سازی، الزامی بودن، راهنما و حد طول.
متغیرهای قالب پیام: {code} (الزامی در body)، {site_name}، {expiry_minutes}، {username}، {first_name}، {mobile}، {email}. برچسب label از سرور است؛ قابل تغییر نیست. preview قالب پیام نمونه با داده فرضی برچسب‌خورده مجاز است، نه داده عملیاتی.

## پیش‌نمایش، دانلود و عملیات فایل
urls.preview["1"/"2"/"3"] لینک پیش‌نمایش زنده داخل وردپرس (nonce محافظت‌شده). iframe در همان سایت، ابعاد موبایل 390px، تبلت 768px، دسکتاپ. پیش‌نمایش فعلی روش‌های آزمایشی را نشان می‌دهد و سرور OTP ندارد؛ آن را «پیش‌نمایش» بنامید. تنظیمات ذخیره شده را نمایش می‌دهد؛ برای پیش‌نمایش تغییرات ذخیره‌نشده وعده ندهید. به JS و CSS عمومی و سه طرح اصلی دست نزنید.

خروجی واقعی از admin-post.php، از bridge استفاده شود:
- LoginovaAdmin.download('loginova_users_export', urls.users_export_nonce, {role:"",verified:0 یا 1,columns:["id","name","mobile"],format:"xlsx" یا "csv",confirm:1})
- LoginovaAdmin.download('loginova_csv', urls.reports_export_nonce, {event,result,provider,from,to})
- LoginovaAdmin.download('loginova_export', urls.settings_export_nonce,{})
این دانلودها فرم مرورگر ارسال می‌کنند؛ داده کاربر به Base44 منتقل نشود. انتخاب ستون حداقل یک ستون از bootstrap.columns. فایل کاربران بر اساس نقش و «فقط تأییدشده» یا همه است؛ جستجو و فیلتر «فقط تأییدنشده» جدول روی خروجی اعمال نمی‌شود. به کاربر دامنه خروجی را بگویید. CSV برای نبود PharData. گزارش CSV حداکثر ۵۰۰۰ ردیف. خروجی تنظیمات فاقد کلید API است. برای XLSX/CSV تأیید دسترسی به اطلاعات شخصی لازم است. پس از شروع دانلود پیام «درخواست دانلود ارسال شد» نه موفقیت قطعی ساخت فایل.

فایل JSON را محلی بخوانید، با settings.import.preview بررسی و سپس با token و revision تأیید کنید. CSV انتقال شماره حداکثر ۵۰۰ ردیف، ۶۵KB، ستون user_id,mobile. انتقال فقط پیشنهاد شماره است؛ هیچ شماره خودکار تأیید نشده و کاربر باید مالکیت را با OTP و رمز فعلی تأیید کند. هیچ اتصال مستقیم خودکار Digits ادعا نکنید.

## قابلیت‌های نسخه 1.6.0

- registration_channels و recovery_channels پیش‌فرض inherit، مطابق نسخه قبل‌اند. sms یعنی نیازمند کلید ارائه‌دهنده، email یعنی ایمیل WP، both هر دو. ثبت‌نام فقط روش‌هایی عرضه می‌کند که حساب تازه واقعاً راه ورود قابل‌استفاده داشته باشد؛ تعارض Digits همچنان رعایت می‌شود.
- reset_otp برای کد بازیابی فعال باشد؛ لینک ایمیلی استاندارد در replace_reset باقی می‌ماند.
- mfa_enabled پیش‌فرض 0؛ افزودن انتخاب اختیاری mfa در login_methods، نه الزام MFA برای همه روش‌ها. mfa_channel=auto یعنی شماره تأییدشده قابل استفاده، در غیر این صورت ایمیل حساب؛ sms/email انتخاب ثابت مدیر. mfa_ready به معنی وجود پیکربندی قابل استفاده است، نه تحویل پیام یا آماده بودن تک‌تک کاربران.
- روش پیش‌فرض همچنان یکی از password/email_otp/sms_otp است. روشن کردن MFA، روش‌های دیگر را غیرفعال نمی‌کند؛ هیچ ادعای MFA اجباری یا MFA مدیر نکنید.
- درخواست عمومی POST loginova_mfa_start با nonce/token صادرشده از loginova_init، identifier و password. پاسخ موفق فقط ticket، target ماسک‌شده و message است. کوکی ورود صادر نمی‌شود. سپس loginova_mfa_verify با nonce/token همان مرورگر، ticket، code، remember و redirect. فقط پس از اعتبار دو عامل نتیجه ورود و redirect برگشت داده می‌شود. هیچ ticket یا رمز در storage/URL قرار نگیرد. ارسال مجدد با بازگشت و ورود دوباره رمز و رعایت cooldown انجام شود.
- PHP/JS فرم عمومی در همین نسخه ادغام شده است؛ Base44 فقط رابط مدیریت را طراحی کند.
