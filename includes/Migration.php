<?php
namespace Loginova;
if (!defined('ABSPATH')) exit;
/** Import candidate mappings only. Ownership is never inferred from imported data. */
final class Migration {
 public static function boot(){foreach(['preview','apply','rollback'] as $a)add_action('admin_post_loginova_migration_'.$a,[self::class,$a]);}
 private static function guard($action){if(!current_user_can('manage_options'))wp_die('دسترسی غیرمجاز','',['response'=>403]);check_admin_referer('loginova_migration_'.$action);}
 private static function back($status){wp_safe_redirect(add_query_arg(['page'=>'loginova','tab'=>'digits','ln_status'=>$status],admin_url('admin.php')));exit;}
 private static function key(){return 'loginova_migration_'.get_current_user_id();}
 private static function candidate($uid,$mobile){$u=get_user_by('id',$uid);if(!$u||!$u->roles||array_diff($u->roles,['subscriber','customer'])||user_can($u,'manage_options'))return 'کاربر نامعتبر یا دارای نقش حساس';if(!$mobile)return 'شماره نامعتبر';$owner=Database::mobile_user($mobile);if($owner&&$owner!==$uid)return 'شماره متعلق به حساب تأییدشده دیگر است';if(Frontend::verified_mobile($uid))return 'کاربر دارای شماره تأییدشده است';return '';}
 public static function preview(){self::guard('preview');$raw=isset($_POST['mapping'])&&is_string($_POST['mapping'])?wp_unslash($_POST['mapping']):'';if(strlen($raw)>65000)self::back('failed');$lines=preg_split('/\r\n|\n|\r/',trim($raw));if(count($lines)>501)self::back('failed');$rows=[];$uids=[];$mobiles=[];foreach($lines as $line){if(trim($line)===''||strtolower(trim($line))==='user_id,mobile')continue;$cols=str_getcsv($line);if(count($cols)!==2)self::back('failed');$id=Auth::digits(trim($cols[0]));$uid=ctype_digit($id)?(int)$id:0;$mobile=Auth::mobile($cols[1]);$rows[]=['uid'=>$uid,'mobile'=>$mobile];$uids[$uid]=($uids[$uid]??0)+1;$mobiles[$mobile]=($mobiles[$mobile]??0)+1;}if(!$rows)self::back('failed');foreach($rows as &$r)$r['error']=($uids[$r['uid']]>1||$mobiles[$r['mobile']]>1)?'تکرار در فایل':self::candidate($r['uid'],$r['mobile']);unset($r);set_transient(self::key(),$rows,600);self::back('migration_preview');}
 public static function apply(){self::guard('apply');$rows=get_transient(self::key());if(!is_array($rows)||!Database::lock('migration'))self::back('failed');$backup=[];try{foreach($rows as $r){$uid=(int)$r['uid'];if($r['error']||self::candidate($uid,$r['mobile']))continue;$old=get_user_meta($uid,'_loginova_pending_mobile',true);if($old===$r['mobile'])continue;if(update_user_meta($uid,'_loginova_pending_mobile',$r['mobile']))$backup[]=['uid'=>$uid,'before'=>$old,'after'=>$r['mobile']];}if($backup)update_option('loginova_migration_backup',$backup,false);delete_transient(self::key());}finally{Database::unlock('migration');}self::back($backup?'saved':'failed');}
 public static function rollback(){self::guard('rollback');if(!Database::lock('migration'))self::back('failed');try{$rows=get_option('loginova_migration_backup',[]);foreach((array)$rows as $r){$uid=(int)$r['uid'];if(get_user_meta($uid,'_loginova_pending_mobile',true)!==$r['after'])continue;if($r['before']==='')delete_user_meta($uid,'_loginova_pending_mobile',$r['after']);else update_user_meta($uid,'_loginova_pending_mobile',$r['before'],$r['after']);}delete_option('loginova_migration_backup');}finally{Database::unlock('migration');}self::back('saved');}
 // The API uses a separate, one-time per-admin preview; the classic forms remain available.
 private static function api_error($code,$message,$status=400){return new \WP_Error($code,$message,['status'=>$status]);}
 private static function api_key(){return 'loginova_migration_api_'.get_current_user_id();}
 public static function prepare_mapping($raw){
  if(!is_string($raw)||strlen($raw)>65000)return self::api_error('csv','فایل CSV معتبر نیست یا بیش از حد بزرگ است.');
  $raw=preg_replace('/^\xEF\xBB\xBF/','',$raw);$lines=preg_split('/\r\n|\n|\r/',trim($raw));if(count($lines)>501)return self::api_error('csv','حداکثر ۵۰۰ ردیف مجاز است.');
  $rows=[];$uids=[];$mobiles=[];
  foreach($lines as $line){if(trim($line)===''||strtolower(trim($line))==='user_id,mobile')continue;$cols=str_getcsv($line);if(count($cols)!==2)return self::api_error('csv','ستون‌ها باید user_id,mobile باشند.');$id=Auth::digits(trim($cols[0]));$uid=ctype_digit($id)?(int)$id:0;$mobile=Auth::mobile($cols[1]);$rows[]=['uid'=>$uid,'mobile'=>$mobile];$uids[$uid]=($uids[$uid]??0)+1;$mobiles[$mobile]=($mobiles[$mobile]??0)+1;}
  if(!$rows||count($rows)>500)return self::api_error('csv','ردیف قابل بررسی وجود ندارد یا تعداد بیش از ۵۰۰ است.');
  $items=[];$ready=0;foreach($rows as &$r){$r['error']=($uids[$r['uid']]>1||$mobiles[$r['mobile']]>1)?'تکرار در فایل':self::candidate($r['uid'],$r['mobile']);if(!$r['error'])$ready++;$items[]=['uid'=>$r['uid'],'mobile_masked'=>$r['mobile']?substr($r['mobile'],0,4).'***'.substr($r['mobile'],-4):'—','error'=>$r['error']];}unset($r);
  $token=bin2hex(random_bytes(24));if(!set_transient(self::api_key(),['token'=>$token,'rows'=>$rows],600))return self::api_error('storage','ذخیره پیش‌نمایش موقت انجام نشد.',500);
  return ['token'=>$token,'items'=>$items,'ready'=>$ready,'rejected'=>count($rows)-$ready,'expires_in'=>600];
 }
 public static function apply_mapping($confirm,$token){
  if(!$confirm||!is_string($token))return self::api_error('confirm','تأیید پیش‌نمایش لازم است.');
  if(!Database::lock('migration'))return self::api_error('busy','انتقال دیگری در حال انجام است.',409);
  try{$preview=get_transient(self::api_key());if(!is_array($preview)||!hash_equals($preview['token'],$token))return self::api_error('expired','پیش‌نمایش منقضی یا نامعتبر است.',409);
   $backup=[];$skipped=0;
   foreach($preview['rows'] as $r){$uid=(int)$r['uid'];if($r['error']||self::candidate($uid,$r['mobile'])){$skipped++;continue;}$old=(string)get_user_meta($uid,'_loginova_pending_mobile',true);if($old===$r['mobile']||!update_user_meta($uid,'_loginova_pending_mobile',$r['mobile'])){$skipped++;continue;}$backup[]=['uid'=>$uid,'before'=>$old,'after'=>$r['mobile']];}
   if($backup&&!update_option('loginova_migration_backup',$backup,false)&&get_option('loginova_migration_backup')!==$backup){delete_transient(self::api_key());return self::api_error('backup_failed','بخشی از پیشنهادها ذخیره شدند، اما نسخه بازگردانی ذخیره نشد.',500);}
   delete_transient(self::api_key());return ['applied'=>count($backup),'skipped'=>$skipped,'verified'=>false];
  }finally{Database::unlock('migration');}
 }
 public static function rollback_mapping(){
  if(!Database::lock('migration'))return self::api_error('busy','انتقال دیگری در حال انجام است.',409);
  try{$rows=get_option('loginova_migration_backup',[]);if(!$rows)return self::api_error('no_backup','نسخه قابل بازگردانی وجود ندارد.');
   $restored=0;$skipped=0;$failed=[];
   foreach((array)$rows as $r){$uid=(int)$r['uid'];if(get_user_meta($uid,'_loginova_pending_mobile',true)!==$r['after']){$skipped++;continue;}$ok=$r['before']===''?delete_user_meta($uid,'_loginova_pending_mobile',$r['after']):update_user_meta($uid,'_loginova_pending_mobile',$r['before'],$r['after']);if($ok)$restored++;else $failed[]=$r;}
   if($failed)update_option('loginova_migration_backup',$failed,false);else delete_option('loginova_migration_backup');return ['restored'=>$restored,'skipped'=>$skipped,'failed'=>count($failed)];
  }finally{Database::unlock('migration');}
 }
 public static function view(){echo '<div class="ln-card"><h2>انتقال ایمن شماره‌ها از فایل خروجی</h2><p>فایل CSV را با ستون‌های user_id,mobile از منبع معتبر خود آماده کنید. فقط پیشنهاد شماره ذخیره می‌شود؛ کاربر باید پس از ورود و ارائه رمز فعلی، مالکیت شماره را با OTP تأیید کند. هیچ شماره‌ای خودکار به حساب متصل نمی‌شود.</p><form method="post" action="'.esc_url(admin_url('admin-post.php')).'">';wp_nonce_field('loginova_migration_preview');echo '<input type="hidden" name="action" value="loginova_migration_preview"><label class="ln-control"><span>فایل CSV (حداکثر ۵۰۰ ردیف)</span><input type="file" id="ln-migration-file" accept=".csv,text/csv"></label><label class="ln-control"><span>محتوای CSV</span><textarea name="mapping" rows="6" required placeholder="user_id,mobile"></textarea></label>';submit_button('بررسی تعارض‌ها (Dry Run)','secondary');echo '</form>';
 $rows=get_transient(self::key());if(is_array($rows)){echo '<h2>پیش‌نمایش (بدون اعمال)</h2><div class="ln-table-scroll"><table class="widefat"><thead><tr><th>شناسه کاربر</th><th>شماره ماسک‌شده</th><th>نتیجه</th></tr></thead><tbody>';foreach($rows as $r)echo '<tr><td>'.esc_html($r['uid']).'</td><td dir="ltr">'.esc_html($r['mobile']?substr($r['mobile'],0,4).'***'.substr($r['mobile'],-4):'—').'</td><td>'.esc_html($r['error']?:'آماده پیشنهاد تأیید').'</td></tr>';echo '</tbody></table></div><form method="post" action="'.esc_url(admin_url('admin-post.php')).'">';wp_nonce_field('loginova_migration_apply');echo '<input type="hidden" name="action" value="loginova_migration_apply">';submit_button('ذخیره پیشنهادهای بدون تعارض');echo '</form>';}
 if(get_option('loginova_migration_backup')){echo '<form method="post" action="'.esc_url(admin_url('admin-post.php')).'">';wp_nonce_field('loginova_migration_rollback');echo '<input type="hidden" name="action" value="loginova_migration_rollback">';submit_button('بازگردانی آخرین پیشنهادها','secondary');echo '</form>';}echo '</div>';}
}
