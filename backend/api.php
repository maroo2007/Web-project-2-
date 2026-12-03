<?php
require __DIR__.'/config.php';
$b=json_decode(file_get_contents('php://input'),true)?:[];$a=$_GET['a']??'';
function uid(){return $_SESSION['uid']??out(['error'=>'Log in first.'],401);}
function total($u){return (int)q('SELECT COALESCE(SUM(points),0) t FROM scores WHERE user_id=?',[$u])->fetch()['t'];}
function doneM($u){return array_column(q('SELECT DISTINCT c.mission_id m FROM player_progress p JOIN challenges c ON c.id=p.challenge_id WHERE p.user_id=? AND p.completed=1',[$u])->fetchAll(),'m');}
function open_($m,$u){$d=doneM($u);foreach(q('SELECT requires_mission_id r FROM mission_dependencies WHERE mission_id=?',[$m])->fetchAll() as $r)if(!in_array($r['r'],$d))return false;return true;}
function award($u,$p,$why){q('INSERT INTO scores(user_id,points,reason) VALUES(?,?,?)',[$u,$p,$why]);}
function badge($u,$code){$x=q('SELECT id FROM achievements WHERE code=?',[$code])->fetch();if($x)q('INSERT IGNORE INTO player_achievements(user_id,achievement_id) VALUES(?,?)',[$u,$x['id']]);}
if($a==='register'){$n=trim($b['username']??'');$p=$b['password']??'';if(!preg_match('/^[A-Za-z0-9_]{3,20}$/',$n)||strlen($p)<6)out(['error'=>'Username 3-20 letters or numbers, password 6+ characters.'],400);
 $df=in_array($b['difficulty']??'',['explorer','adventurer','pharaoh'])?$b['difficulty']:'explorer';
 try{q('INSERT INTO users(username,pass_hash,avatar,difficulty) VALUES(?,?,?,?)',[$n,password_hash($p,PASSWORD_DEFAULT),mb_substr($b['avatar']??'A',0,2),$df]);}catch(Exception $e){out(['error'=>'That name is taken. Try another.'],409);}
 session_regenerate_id(true);$_SESSION['uid']=db()->lastInsertId();out(['ok'=>1]);}
if($a==='login'){$u=q('SELECT * FROM users WHERE username=? AND is_guest=0',[$b['username']??''])->fetch();if(!$u||!password_verify($b['password']??'',$u['pass_hash']))out(['error'=>'Wrong name or password.'],401);session_regenerate_id(true);$_SESSION['uid']=$u['id'];out(['ok'=>1]);}
if($a==='guest'){$n='guest'.random_int(1000,99999);q('INSERT INTO users(username,is_guest,avatar) VALUES(?,1,?)',[$n,'G']);session_regenerate_id(true);$_SESSION['uid']=db()->lastInsertId();out(['ok'=>1]);}
if($a==='logout'){session_destroy();out(['ok'=>1]);}
$u=uid();
if($a==='state'){$me=q('SELECT username,avatar,difficulty FROM users WHERE id=?',[$u])->fetch();$t=total($u);$d=doneM($u);$ms=[];
 foreach(q('SELECT * FROM missions ORDER BY seq')->fetchAll() as $m){$st=in_array($m['id'],$d)?'done':(open_($m['id'],$u)?'open':'locked');$ms[]=['seq'=>$m['seq'],'title'=>$st==='locked'?'Locked mission':$m['title'],'status'=>$st,'story'=>$st==='locked'?null:$m['story'],'clue'=>$st==='done'?$m['clue_next']:null];}
 $cl=null;foreach($ms as $m)if($m['status']==='done')$cl=$m['clue'];
 out(['user'=>$me,'total'=>$t,'level'=>intdiv($t,300)+1,'missions'=>$ms,'clue'=>$cl,'symbols'=>array_column(q('SELECT symbol FROM collected_symbols WHERE user_id=?',[$u])->fetchAll(),'symbol'),
 'badges'=>q('SELECT a.code,a.title FROM player_achievements p JOIN achievements a ON a.id=p.achievement_id WHERE p.user_id=?',[$u])->fetchAll(),
 'chamber_ready'=>count($d)>=5,'rank'=>1+(int)q('SELECT COUNT(*) c FROM (SELECT user_id,SUM(points) s FROM scores GROUP BY user_id HAVING s>?) x',[$t])->fetch()['c'],
 'board'=>q('SELECT u.username,SUM(s.points) pts FROM scores s JOIN users u ON u.id=s.user_id WHERE s.created_at>=CURDATE() GROUP BY u.id ORDER BY pts DESC LIMIT 5')->fetchAll()]);}
if($a==='scan'){$code=strtoupper(preg_replace('/[^A-Za-z0-9]/','',$b['code']??''));$c=q('SELECT c.*,a.name an,a.background,a.source_url FROM challenges c JOIN artifacts a ON a.id=c.artifact_id WHERE a.code=?',[$code])->fetch();
 if(!$c)out(['status'=>'unknown','message'=>'That code is not part of the quest.']);
 if(!open_($c['mission_id'],$u))out(['status'=>'locked','message'=>'This secret is not ready yet. Complete earlier missions first.']);
 $_SESSION['scan'][$c['id']]=($b['source']??'')==='qr'?'qr':'demo';
 $pr=q('SELECT attempts,hints_used,completed FROM player_progress WHERE user_id=? AND challenge_id=?',[$u,$c['id']])->fetch()?:['attempts'=>0,'hints_used'=>0,'completed'=>0];
 $o=null;if($c['type']!=='text'){$o=q('SELECT id,answer_text t FROM challenge_answers WHERE challenge_id=?',[$c['id']])->fetchAll();shuffle($o);}
 out(['status'=>'ok','challenge'=>['id'=>$c['id'],'title'=>$c['title'],'type'=>$c['type'],'prompt'=>$c['prompt'],'difficulty'=>$c['difficulty'],'points'=>['easy'=>50,'medium'=>100,'hard'=>200][$c['difficulty']],'options'=>$o,'artifact'=>$c['an'],'background'=>$c['background'],'source'=>$c['source_url'],'attempts'=>(int)$pr['attempts'],'hints'=>(int)$pr['hints_used'],'completed'=>(bool)$pr['completed']]]);}
if($a==='hint'){$c=q('SELECT * FROM challenges WHERE id=?',[(int)($b['challenge_id']??0)])->fetch();if(!$c||!open_($c['mission_id'],$u))out(['error'=>'No access.'],403);
 q('INSERT INTO player_progress(user_id,challenge_id,hints_used) VALUES(?,?,1) ON DUPLICATE KEY UPDATE hints_used=hints_used+1',[$u,$c['id']]);out(['hint'=>$c['hint']]);}
if($a==='answer'){$c=q('SELECT c.*,m.symbol,m.clue_next FROM challenges c JOIN missions m ON m.id=c.mission_id WHERE c.id=?',[(int)($b['challenge_id']??0)])->fetch();if(!$c||!open_($c['mission_id'],$u))out(['error'=>'No access.'],403);
 $pr=q('SELECT * FROM player_progress WHERE user_id=? AND challenge_id=?',[$u,$c['id']])->fetch();if($pr&&$pr['completed'])out(['correct'=>true,'already'=>true,'gained'=>0,'total'=>total($u)]);
 $in=$b['answer']??'';$ok=false;
 if($c['type']==='choice')$ok=(bool)q('SELECT 1 FROM challenge_answers WHERE id=? AND challenge_id=? AND is_correct=1',[(int)$in,$c['id']])->fetch();
 elseif($c['type']==='text')$ok=(bool)q('SELECT 1 FROM challenge_answers WHERE challenge_id=? AND is_correct=1 AND answer_text=?',[$c['id'],mb_strtolower(trim((string)$in))])->fetch();
 else{$ids=array_column(q('SELECT id FROM challenge_answers WHERE challenge_id=? ORDER BY position',[$c['id']])->fetchAll(),'id');$ok=is_array($in)&&array_map('intval',$in)===array_map('intval',$ids);}
 q('INSERT INTO player_progress(user_id,challenge_id,attempts) VALUES(?,?,1) ON DUPLICATE KEY UPDATE attempts=attempts+1',[$u,$c['id']]);
 if(!$ok)out(['correct'=>false,'message'=>'Not quite. Look again and try once more.']);
 $hu=(int)q('SELECT hints_used h FROM player_progress WHERE user_id=? AND challenge_id=?',[$u,$c['id']])->fetch()['h'];
 $g=['easy'=>50,'medium'=>100,'hard'=>200][$c['difficulty']];award($u,$g,'challenge');$tot=$g;
 if($hu===0){award($u,50,'no hints');$tot+=50;}
 if(($_SESSION['scan'][$c['id']]??'')==='qr'){award($u,100,'hidden QR');$tot+=100;badge($u,'qr');}
 award($u,300,'mission complete');$tot+=300;
 q('UPDATE player_progress SET completed=1,points_awarded=?,completed_at=NOW() WHERE user_id=? AND challenge_id=?',[$tot,$u,$c['id']]);
 badge($u,'first');if($c['symbol'])q('INSERT IGNORE INTO collected_symbols(user_id,symbol,mission_id) VALUES(?,?,?)',[$u,$c['symbol'],$c['mission_id']]);
 out(['correct'=>true,'gained'=>$tot,'symbol'=>$c['symbol'],'clue'=>$c['clue_next'],'total'=>total($u)]);}
if($a==='chamber'){if(count(doneM($u))<5||(int)q('SELECT COUNT(*) c FROM collected_symbols WHERE user_id=?',[$u])->fetch()['c']<3)out(['error'=>'The door stays shut.'],403);
 if(!q('SELECT 1 FROM player_achievements p JOIN achievements a ON a.id=p.achievement_id WHERE p.user_id=? AND a.code="pharaoh"',[$u])->fetch()){award($u,500,'chamber');badge($u,'pharaoh');}
 out(['ok'=>1,'total'=>total($u),'name'=>q('SELECT username FROM users WHERE id=?',[$u])->fetch()['username']]);}
out(['error'=>'Unknown action'],404);
