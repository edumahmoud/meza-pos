<?php
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

Artisan::command('meeza:bootstrap-owner', function (): int {
    $name=getenv('MEEZA_BOOTSTRAP_USERNAME') ?: '';
    if (!preg_match('/^[a-z0-9._-]{3,60}$/',$name)) { $this->error('Set a valid MEEZA_BOOTSTRAP_USERNAME.'); return 1; }
    if (User::query()->where('username',$name)->exists()) return 0;
    if (User::query()->exists()) { $this->error('Automatic bootstrap only runs on a new user database.'); return 1; }
    $password=getenv('MEEZA_BOOTSTRAP_PASSWORD') ?: $this->secret('Temporary password');
    if (!is_string($password) || strlen($password)<20) { $this->error('Use at least 20 characters.'); return 1; }
    DB::transaction(function () use($name,$password) {
        // Lock the seeded configuration row so two startups cannot create two owners.
        DB::table('system_settings')->where('id',1)->lockForUpdate()->firstOrFail();
        if (User::query()->exists()) return;
        $branch=(string)Str::uuid();
        DB::table('branches')->insert(['id'=>$branch,'name'=>'الفرع الرئيسي']);
        $u=User::create(['username'=>$name,'full_name'=>'مدير النظام','password'=>$password,'password_reset_required'=>true]);
        $u->forceFill(['role'=>'admin','branch_id'=>$branch])->save();
        $u->assignRole('admin');
    });
    $this->info('Owner created. The temporary password must be changed on first login.');
    return 0;
})->purpose('Create the first owner of an empty database only');

Artisan::command('meeza:reset-owner', function (): int {
    $name=getenv('MEEZA_RESET_OWNER') ?: '';
    $password=getenv('MEEZA_RESET_PASSWORD') ?: '';
    if (!preg_match('/^[a-z0-9._-]{3,60}$/',$name)) { $this->error('Set MEEZA_RESET_OWNER.'); return 1; }
    if (strlen($password)<12) { $this->error('Set MEEZA_RESET_PASSWORD with at least 12 characters.'); return 1; }
    $user=User::query()->where('username',$name)->where('is_deleted',false)->first();
    if (!$user) { $this->error('No such active user.'); return 1; }
    $user->forceFill(['password'=>$password,'password_reset_required'=>true])->save();
    DB::table('sessions')->where('user_id',$user->id)->delete();
    $this->info('Owner password reset; the user must choose a new password at first sign-in.');
    return 0;
})->purpose('One-off owner password reset driven by deployment environment variables');
