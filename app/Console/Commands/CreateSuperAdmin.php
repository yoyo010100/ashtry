<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Models\AuthSetting;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

use function Laravel\Prompts\password;
use function Laravel\Prompts\text;

/**
 * Creates a super admin from typed answers, so credentials never live in code.
 *
 * The password is not accepted as an option, because it would stay in the
 * shell history and the process list.
 */
#[Signature('ashtry:create-super-admin')]
#[Description('Create a super admin account, asking for the name, email and password')]
class CreateSuperAdmin extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        if (! $this->input->isInteractive()) {
            $this->components->error('This command asks for a password, so it must be run interactively.');

            return self::FAILURE;
        }

        $minimum = max(1, AuthSetting::current()->min_password_length);

        $name = trim(text(
            label: 'Name',
            required: true,
            validate: fn (string $value): ?string => $this->firstError('name', trim($value), ['required', 'max:120']),
        ));

        $email = $this->normalizeEmail(text(
            label: 'Email',
            required: true,
            validate: fn (string $value): ?string => $this->firstError(
                'email',
                $this->normalizeEmail($value),
                ['required', 'email', 'max:191', 'unique:admins,email'],
            ),
        ));

        $password = password(
            label: 'Password',
            required: true,
            validate: fn (string $value): ?string => $this->firstError('password', $value, ['required', "min:{$minimum}"]),
        );

        password(
            label: 'Confirm password',
            required: true,
            validate: fn (string $value): ?string => $value === $password ? null : 'The passwords do not match.',
        );

        $admin = new Admin;
        $admin->forceFill([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'role' => Admin::ROLE_SUPER,
            'is_active' => true,
            'must_change_password' => false,
        ])->save();

        $this->components->info("Super admin [{$admin->email}] created.");

        return self::SUCCESS;
    }

    /**
     * @param  list<string>  $rules
     */
    private function firstError(string $field, string $value, array $rules): ?string
    {
        return Validator::make([$field => $value], [$field => $rules])->errors()->first() ?: null;
    }

    private function normalizeEmail(string $email): string
    {
        return Str::lower(trim($email));
    }
}
