<?php
namespace Database\Seeders;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $roles=['admin'=>'مدير عام','it_support'=>'دعم فني','general_manager'=>'مدير تنفيذي','branch_manager'=>'مدير فرع',
            'supervisor'=>'مشرف','cashier'=>'كاشير','storekeeper'=>'أمين مخزن','employee'=>'موظف','worker'=>'عامل','cleaner'=>'خدمات'];
        $seniority=100;
        foreach($roles as $name=>$label){
            Role::findOrCreate($name,'web');
            DB::table('app_roles')->insertOrIgnore(['id'=>(string)Str::uuid(),'role_key'=>$name,'role_name'=>$label,'seniority'=>$seniority,'is_system'=>true]);
            $seniority-=10;
        }
        DB::table('system_settings')->insertOrIgnore(['id'=>1,'app_name'=>'Meeza POS','currency'=>'ج.م']);
    }
}
