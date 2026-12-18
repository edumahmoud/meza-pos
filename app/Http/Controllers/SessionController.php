<?php
namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class SessionController extends Controller
{
    public function show(Request $request): array
    {
        $user=$request->user();
        if (!$user || $user->is_deleted) return ['user'=>null,'csrf'=>csrf_token()];
        if ($user->password_reset_required) return ['user'=>null,'resetRequired'=>true,'csrf'=>csrf_token()];
        return ['user'=>$user->publicProfile(),'csrf'=>csrf_token()];
    }

    /** Per-user menu and bottom-bar layout, kept on the user row so it follows them across devices. */
    public function savePreferences(Request $request): array
    {
        $data=$request->validate(['hidden'=>'array','hidden.*'=>'string|max:40','order'=>'array','order.*'=>'string|max:40',
            'bottom'=>'array|max:4','bottom.*'=>'string|max:40']);
        $user=$request->user();
        $user->ui_prefs=json_encode($data, JSON_UNESCAPED_UNICODE);
        $user->save();
        return ['uiPrefs'=>$data];
    }

    public function login(Request $request): array
    {
        $input=$request->validate(['username'=>'required|string|max:120','password'=>'required|string|max:1024']);
        $user=User::query()->whereRaw('LOWER(username) = ?', [mb_strtolower(trim($input['username']))])->where('is_deleted',false)->first();
        // Dummy verifier keeps the missing-account path from skipping password work.
        $hash=$user?->getAuthPassword() ?? config('meeza.dummy_password_hash');
        if (!Hash::check($input['password'],$hash) || !$user?->getAuthPassword()) throw ValidationException::withMessages(['username'=>'اسم المستخدم أو كلمة المرور غير صحيحة.']);
        if (Hash::needsRehash($hash)) $user->forceFill(['password'=>$input['password']])->save();
        Auth::login($user);
        $request->session()->regenerate();
        if (!$user->password_reset_required && !$user->hasRole('admin')) {
            $today=now('Africa/Cairo')->toDateString();
            DB::table('users')->where('id',$user->id)->where(fn($q)=>$q->whereNull('last_login_date')->orWhere('last_login_date','<>',$today))
                ->update(['last_login_date'=>$today,'days_worked_accumulated'=>DB::raw('COALESCE(days_worked_accumulated,0)+1'),'total_days_worked'=>DB::raw('COALESCE(total_days_worked,0)+1')]);
        }
        return $this->show($request);
    }

    public function logout(Request $request): array
    {
        Auth::logout(); $request->session()->invalidate(); $request->session()->regenerateToken();
        return ['user'=>null,'csrf'=>csrf_token()];
    }

    public function reset(Request $request): array
    {
        $user=$request->user(); abort_unless($user && !$user->is_deleted && $user->password_reset_required,403);
        $input=$request->validate(['password'=>['required','string','max:128',Password::min(12)->letters()->numbers()]]);
        if (Hash::check($input['password'],$user->getAuthPassword())) throw ValidationException::withMessages(['password'=>'اختر كلمة مرور مختلفة عن المؤقتة.']);
        $user->forceFill(['password'=>$input['password'],'password_reset_required'=>false])->save();
        DB::table('sessions')->where('user_id',$user->id)->where('id','<>',$request->session()->getId())->delete();
        $request->session()->regenerate();
        return $this->show($request);
    }

    public function changeProfile(Request $request): array
    {
        $user=$request->user(); abort_if($user->is_deleted || $user->password_reset_required,403);
        $data=$request->validate(['phone_number'=>'nullable|string|max:40','current_password'=>'required_with:password|current_password','password'=>['sometimes','required','string','max:128',Password::min(12)->letters()->numbers()]]);
        $user->phone_number=$data['phone_number']??null;
        if (!empty($data['password'])) {
            $user->password=$data['password'];
            DB::table('sessions')->where('user_id',$user->id)->where('id','<>',$request->session()->getId())->delete();
            $request->session()->regenerate();
        }
        $user->save();
        return $this->show($request);
    }
}
