<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ClinicPostmanTest extends TestCase
{
    use LazilyRefreshDatabase;

    // Run the shipped collection workflow against an isolated database without real sends.
    public function test_complete_postman_workflow_uses_valid_routes_and_real_record_ids(): void
    {
        Http::preventStrayRequests();
        $actor = User::factory()->create(['role' => 'super_admin']);
        $date = now()->addDays(2);
        $vars = ['base_url' => '', 'email' => $actor->email, 'password' => 'password', 'csrf_token' => '', 'run_id' => 'postman-test', 'appointment_date' => $date->toDateString(), 'booking_weekday' => (string) $date->dayOfWeek, 'clinic_today' => now()->toDateString()];
        $collection = json_decode(file_get_contents(base_path('ClinicComplete.postman_collection.json')), true, 512, JSON_THROW_ON_ERROR);
        foreach ($collection['item'] as $folder) {
            foreach ($folder['item'] as $item) {
                $skip = collect($item['event'] ?? [])->contains(fn ($event) => $event['listen'] === 'prerequest');
                if ($skip) {
                    continue;
                }
                $replace = fn (string $text) => preg_replace_callback('/\{\{([^}]+)\}\}/', fn ($m) => $vars[$m[1]] ?? $m[0], $text);
                $path = $replace($item['request']['url']);
                $this->assertStringNotContainsString('{{', $path, $item['name']);
                $payload = isset($item['request']['body']) ? json_decode($replace($item['request']['body']['raw']), true, 512, JSON_THROW_ON_ERROR) : [];
                if (str_ends_with($path, '/check-in')) {
                    $this->travelTo($date->copy()->setTime(5, 0));
                }
                $response = $this->json($item['request']['method'], $path, $payload, ['X-CSRF-TOKEN' => $vars['csrf_token']]);
                $this->assertTrue($response->getStatusCode() >= 200 && $response->getStatusCode() < 300, $item['name'].': '.$response->getContent());
                if ($path === '/login' && $item['request']['method'] === 'GET') {
                    preg_match('/name="csrf-token" content="([^"]+)"/', $response->getContent(), $match);
                    $vars['csrf_token'] = $match[1];

                    continue;
                }
                if ($path === '/login') {
                    $vars['csrf_token'] = $response->json('csrf_token');
                }
                foreach ($item['event'] ?? [] as $event) {
                    foreach ($event['script']['exec'] ?? [] as $line) {
                        if (preg_match('/set\("([a-z_]+)",\s*String\(pm.response.json\(\).data.id\)\)/', $line, $match)) {
                            $vars[$match[1]] = (string) $response->json('data.id');
                        }
                    }
                }
                if (str_contains($item['name'], 'Find invoice created')) {
                    $invoice = collect($response->json('data'))->firstWhere('appointment_id', (int) $vars['appointment_id']);
                    $this->assertNotNull($invoice);
                    $vars['invoice_id'] = (string) $invoice['id'];
                }
                if ($item['name'] === 'Notification delivery logs') {
                    $vars['notification_id'] = (string) $response->json('data.0.id');
                }
            }
        }
        $this->assertDatabaseHas('clinic_appointments', ['id' => $vars['appointment_id'], 'status' => 'completed']);
        $this->assertDatabaseHas('clinic_payments', ['id' => $vars['payment_id'], 'status' => 'reversed']);
        $this->assertDatabaseHas('clinic_materials', ['id' => $vars['material_id'], 'quantity' => 10]);
        Http::assertNothingSent();
    }
}
