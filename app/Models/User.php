<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasUuids, HasRoles;
    public $timestamps = false;
    protected $guarded = ['id', 'role', 'branch_id'];
    protected $hidden = ['password', 'remember_token'];
    protected function casts(): array
    {
        return ['password' => 'hashed','is_deleted'=>'boolean','password_reset_required'=>'boolean','has_performance_tracking'=>'boolean'];
    }

    public function publicProfile(): array
    {
        return ['id'=>$this->id, 'username'=>$this->username, 'fullName'=>$this->full_name,
            'phoneNumber'=>$this->phone_number, 'role'=>$this->getRoleNames()->first(),
            'branchId'=>$this->branch_id, 'salary'=>(float)$this->salary,
            'hasPerformanceTracking'=>$this->has_performance_tracking, 'createdAt'=>strtotime($this->created_at)*1000,
            'daysWorkedAccumulated'=>$this->days_worked_accumulated, 'totalDaysWorked'=>$this->total_days_worked,
            'uiPrefs'=>json_decode($this->ui_prefs ?? 'null', true)];
    }
}
