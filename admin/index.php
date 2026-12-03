<?php require __DIR__.'/../backend/config.php';
$r=q('SELECT role FROM users WHERE id=?',[$_SESSION['uid']??0])->fetch();if(!$r||$r['role']!=='admin'){http_response_code(403);exit('Admin only. Log in from the game with an admin account first.');}
$base=(isset($_SERVER['HTTPS'])?'https':'http').'://'.$_SERVER['HTTP_HOST'].dirname(dirname($_SERVER['SCRIPT_NAME']));
$arts=q('SELECT code,name FROM artifacts ORDER BY code')->fetchAll();
$pl=q('SELECT u.username,COALESCE(SUM(s.points),0) pts,(SELECT COUNT(*) FROM player_progress p WHERE p.user_id=u.id AND p.completed=1) done FROM users u LEFT JOIN scores s ON s.user_id=u.id WHERE u.role="player" GROUP BY u.id ORDER BY pts DESC')->fetchAll();?>
<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GEM Quest admin</title>
<style>body{font-family:system-ui;background:#17130F;color:#F2E5C9;padding:16px}.q{display:inline-block;background:#fff;color:#000;padding:12px;margin:8px;text-align:center;font-size:13px}table{border-collapse:collapse}td,th{border:1px solid #91652E;padding:6px 10px}@media print{body{background:#fff}.np{display:none}}</style>
<h1 class="np">Admin dashboard</h1><h2 class="np">Printable QR codes</h2><p class="np">Each QR opens its own artifact. Print and place beside the statue, or use as demo cards.</p>
<?php foreach($arts as $x):?><div class="q"><div class="c" data-u="<?=htmlspecialchars($base.'/public/index.html?artifact_id='.$x['code'])?>"></div><b><?=$x['code']?></b><br><?=htmlspecialchars($x['name'])?></div><?php endforeach;?>
<div class="np"><h2>Players</h2><table><tr><th>Player</th><th>Points</th><th>Completed</th></tr><?php foreach($pl as $p):?><tr><td><?=htmlspecialchars($p['username'])?></td><td><?=$p['pts']?></td><td><?=$p['done']?>/5</td></tr><?php endforeach;?></table>
<p>Edit artifacts, riddles, mission order and dependencies in the tables <code>artifacts, challenges, challenge_answers, missions, mission_dependencies</code>. CRUD forms are the next step.</p></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script>document.querySelectorAll('.c').forEach(function(e){new QRCode(e,{text:e.dataset.u,width:150,height:150})})</script>
