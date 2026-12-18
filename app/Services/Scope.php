<?php
namespace App\Services;

use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class Scope
{
    public function active(User $user, array $roles, bool $branchRequired = false): void
    {
        abort_if($user->is_deleted || $user->password_reset_required || !$user->hasAnyRole($roles), 403);
        abort_if(($branchRequired || !$user->hasAnyRole(['admin','general_manager'])) && !$this->validBranch($user), 403, 'Active branch required.');
    }

    public function validBranch(User $user): bool
    {
        return $user->branch_id && DB::table('branches')->where('id', $user->branch_id)->where('is_deleted',false)->exists();
    }

    public function forBranch(Builder $query, User $user, string $column = 'branch_id'): Builder
    {
        return $user->hasAnyRole(['admin','general_manager']) ? $query : $query->where($column, $user->branch_id);
    }

    public function action(User $user, string $action, array $roles): void
    {
        $this->active($user, $roles, true);
        abort_if(DB::table('system_settings')->where('id',1)->value('global_system_lock') && !$user->hasRole('admin'), 403);
        foreach (['user'=>$user->username,'role'=>$user->getRoleNames()->first()] as $type=>$id) {
            $result = DB::table('permission_overrides')->where(['action'=>$action,'target_type'=>$type,'target_id'=>$id])->orderBy('is_allowed')->first();
            if ($result) { abort_if(!$result->is_allowed,403); return; }
        }
    }
}
