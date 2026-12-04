import { redirect } from '@sveltejs/kit';

// Looks live on the profile page now.
export const load = ({ url }) => {
	const game = url.searchParams.get('game');
	redirect(307, `/profile?tab=looks${game ? `&game=${encodeURIComponent(game)}` : ''}`);
};
