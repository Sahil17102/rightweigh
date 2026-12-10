<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('rightweigh:provision-initial-super-admin', function () {
    $email = mb_strtolower(trim((string) env('SUPER_ADMIN_EMAIL')));
    $password = (string) env('SUPER_ADMIN_PASSWORD');
    if ($email === '' || strlen($password) < 16) {
        $this->warn('Initial administrator not provisioned. Set SUPER_ADMIN_EMAIL and a 16+ character SUPER_ADMIN_PASSWORD.');
        return self::SUCCESS;
    }
    $existing = App\Models\User::where('role', 'super_admin')->orderBy('id')->first();
    if ($existing) {
        $existing->forceFill([
            'name' => 'Rightweigh Organization Administrator',
            'email' => $email,
            'password' => $password,
            'email_verified_at' => $existing->email_verified_at ?: now(),
            'is_active' => true,
        ])->save();
        $this->comment('Organization administrator credentials synchronized.');
        return self::SUCCESS;
    }

    if (App\Models\User::whereRaw('LOWER(email) = ?', [$email])->exists()) {
        $this->error('The configured administrator email is already assigned to a different account.');
        return self::FAILURE;
    }

    App\Models\User::create([
        'name' => 'Rightweigh Organization Administrator',
        'email' => $email,
        'password' => $password,
        'role' => 'super_admin',
        'email_verified_at' => now(),
        'is_active' => true,
    ]);
    $this->info('Initial organization administrator provisioned.');

    return self::SUCCESS;
})->purpose('Provision the first organization administrator from private deployment environment variables');
