<?php
namespace Loginova;
if (!defined('ABSPATH')) exit;
interface SmsProviderInterface {public function send($mobile,$code,$message,array $settings,$key): bool;}
abstract class SmsHttp {
 protected function request($url,$data,$headers=[],$json=false,$method='POST'){if(!$url||strpos($url,'https://')!==0)return null; if($json)$headers['Content-Type']='application/json';$args=['method'=>$method,'timeout'=>10,'redirection'=>0,'sslverify'=>true,'headers'=>$headers,'limit_response_size'=>65536];if($method!=='GET')$args['body']=$json?wp_json_encode($data):$data; $r=wp_safe_remote_request($url,$args);if(is_wp_error($r)||wp_remote_retrieve_response_code($r)<200||wp_remote_retrieve_response_code($r)>=300)return null;return json_decode(wp_remote_retrieve_body($r),true);}
}
final class Kavenegar extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool {if(!$key||!preg_match('/^[a-zA-Z0-9]+$/D',$key))return false;$base='https://api.kavenegar.com/v1/'.rawurlencode($key).'/';$pattern=$s['pattern']!==''; $r=$this->request($base.($pattern?'verify/lookup.json':'sms/send.json'),$pattern?['receptor'=>$mobile,'token'=>$code,'template'=>$s['pattern']]:['receptor'=>$mobile,'sender'=>$s['sender'],'message'=>$message]);return (int)($r['return']['status']??0)===200&&!empty($r['entries']);}
}
final class SmsIr extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool {if(!$key)return false;$p=$s['pattern']!=='';if($p&&!ctype_digit($s['pattern']))return false;if(!$p&&!ctype_digit($s['sender']))return false;$body=$p?['mobile'=>$mobile,'templateId'=>(int)$s['pattern'],'parameters'=>[['name'=>$s['parameter'],'value'=>$code]]]:['lineNumber'=>(int)$s['sender'],'messageText'=>$message,'mobiles'=>[$mobile],'sendDateTime'=>null];$r=$this->request('https://api.sms.ir/v1/send/'.($p?'verify':'bulk'),$body,['X-API-KEY'=>$key],true);return (int)($r['status']??0)===1&&!empty($r['data']);}
}
final class Melipayamak extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool {if(!$key||strpos($key,':')===false)return false;[$user,$pass]=explode(':',$key,2);if(!$user||!$pass)return false;$p=$s['pattern']!=='';if($p&&!ctype_digit($s['pattern']))return false;$body=['username'=>$user,'password'=>$pass,'to'=>$mobile,'text'=>$p?$code:$message];if($p)$body['bodyId']=(int)$s['pattern'];else{$body['from']=$s['sender'];$body['isFlash']='false';}$r=$this->request('https://rest.payamak-panel.com/api/SendSMS/'.($p?'BaseServiceNumber':'SendSMS'),$body);$id=(string)($r['Value']??'');return (int)($r['RetStatus']??0)===1&&ctype_digit($id)&&strlen($id)>3;}
}
// Provider-specific contracts. No automatic retry: an ambiguous timeout may already have sent an SMS.
final class Ghasedak extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool{if(!$key)return false;$ref=bin2hex(random_bytes(12));$p=$s['pattern']!=='';$date=gmdate('Y-m-d\TH:i:s\Z');$body=$p?['sendDate'=>$date,'receptors'=>[['mobile'=>$mobile,'clientReferenceId'=>$ref]],'templateName'=>$s['pattern'],'inputs'=>[['param'=>$s['parameter'],'value'=>$code]],'udh'=>true]:['sendDate'=>$date,'lineNumber'=>$s['sender'],'receptor'=>$mobile,'message'=>$message,'clientReferenceId'=>$ref,'udh'=>true];$r=$this->request('https://gateway.ghasedak.me/rest/api/v1/WebService/'.($p?'SendOtpSMS':'SendSingleSMS'),$body,['ApiKey'=>$key],true);return ($r['IsSuccess']??false)===true&&(int)($r['StatusCode']??0)===200&&($p?!empty($r['Data']['Items'][0]['MessageId']):!empty($r['Data']['MessageId']));}
}
final class Mediana extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool{if(!$key)return false;$p=$s['pattern']!=='';$body=$p?['patternCode'=>$s['pattern'],'recipient'=>$mobile,'otpCode'=>$code]:['sendingNumber'=>$s['sender'],'recipients'=>[$mobile],'messageText'=>$message];$r=$this->request('https://api.mediana.ir/sms/v1/send/'.($p?'otp':'sms'),$body,['X-API-KEY'=>$key,'Accept'=>'application/json'],true);return ($r['meta']['code']??'')==='OK'&&!empty($r['meta']['requestId']);}
}
final class FarazSms extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool{if(!$key||$s['pattern']===''||$s['sender']===''||$s['parameter']==='')return false;$r=$this->request('https://api.iranpayamak.com/ws/v1/sms/pattern',['code'=>$s['pattern'],'attributes'=>[$s['parameter']=>$code],'recipient'=>$mobile,'line_number'=>$s['sender'],'number_format'=>'english'],['Api-Key'=>$key,'Accept'=>'application/json'],true);return ($r['status']??'')==='success'&&array_key_exists('data',$r);}
}
final class PayamResan extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool{if(!$key)return false;$p=$s['pattern']!=='';if(!$p&&!ctype_digit($s['sender']))return false;$dest=(int)('98'.substr($mobile,1));$body=$p?['apiKey'=>$key,'templateKey'=>$s['pattern'],'destination'=>$dest,'p1'=>$code]:['apiKey'=>$key,'sender'=>(int)$s['sender'],'text'=>$message,'recipients'=>[['destination'=>$dest,'userTraceId'=>(string)random_int(100000000,999999999)]]];$r=$this->request('https://www.payam-resan.com/uapi/v4/'.($p?'SendTokenSingle':'Send'),$body,['Accept'=>'application/json','source-app'=>'Loginova'],true);return ($r['success']??false)===true&&!empty($r['result'][0]['id']);}
}
final class Amoot extends SmsHttp implements SmsProviderInterface {
 public function send($mobile,$code,$message,array $s,$key):bool{if(!$key)return false;$p=$s['pattern']!=='';if($p&&!ctype_digit($s['pattern']))return false;$line=$s['sender']?:'public';$date=(new \DateTimeImmutable('now',new \DateTimeZone('Asia/Tehran')))->format('Y-m-d H:i:s');$body=$p?['Mobile'=>substr($mobile,1),'LineNumber'=>$line,'PatternCodeID'=>$s['pattern'],'PatternValues'=>$code]:['SendDateTime'=>$date,'SMSMessageText'=>$message,'LineNumber'=>$line,'Mobiles'=>$mobile];$r=$this->request('https://portal.amootsms.com/rest/'.($p?'SendWithPatternOWN':'SendSimple'),$body,['Authorization'=>$key]);if(($r['Status']??'')!=='Success')return false;if(!$p){return in_array($r['Data'][0]['Status']??null,[1,'1','Success'],true);}return true;}
}
final class SmsProviderRegistry {
 public static function catalog(){return ['kavenegar'=>'کاوه‌نگار','melipayamak'=>'ملی پیامک','faraz'=>'فراز اس‌ام‌اس','smsir'=>'SMS.ir','ghasedak'=>'قاصدک','mediana'=>'مدیانا','payamresan'=>'پیام‌رسان','niksms'=>'نیک اس‌ام‌اس','amoot'=>'آموت','modirpayamak'=>'مدیر پیامک'];}
 public static function all(){return apply_filters('loginova_sms_providers',['kavenegar'=>['label'=>'کاوه‌نگار','class'=>Kavenegar::class],'smsir'=>['label'=>'SMS.ir','class'=>SmsIr::class],'melipayamak'=>['label'=>'ملی پیامک','class'=>Melipayamak::class],'ghasedak'=>['label'=>'قاصدک','class'=>Ghasedak::class],'mediana'=>['label'=>'مدیانا','class'=>Mediana::class],'faraz'=>['label'=>'فراز اس‌ام‌اس (الگو)','class'=>FarazSms::class],'payamresan'=>['label'=>'پیام‌رسان V4','class'=>PayamResan::class],'amoot'=>['label'=>'آموت','class'=>Amoot::class]]);}
 public static function get($id){$a=self::all();if(empty($a[$id]['class'])||!is_subclass_of($a[$id]['class'],SmsProviderInterface::class))return null;$class=$a[$id]['class'];return new $class();}
}
final class SmsDispatcher {
 public static function send($mobile,$code,$message,$event='login'){$s=Settings::get();if(!empty($s['messages'][$event]['pattern']))$s['pattern']=$s['messages'][$event]['pattern'];$provider=SmsProviderRegistry::get($s['provider']);try{$ok=$provider&&$provider->send($mobile,$code,$message,$s,Settings::secret());}catch(\Throwable $e){$ok=false;}Database::log('sms',$ok?'ok':'failed',$s['provider']);return $ok;}
}
final class SmsTemplateManager {
 public static function render($template,$code,$user=false,$type='',$target=''){$s=Settings::get();return strtr($template,['{code}'=>$code,'{site_name}'=>wp_strip_all_tags(get_bloginfo('name')),'{expiry_minutes}'=>(string)ceil($s['ttl']/60),'{username}'=>$user?$user->user_login:'','{first_name}'=>$user?$user->first_name:'','{mobile}'=>$type==='mobile'?$target:'','{email}'=>$type==='email'?$target:'']);}
}
